import asyncio
import os
import time
from dataclasses import dataclass, field
from typing import Iterable, List, Optional

import httpx
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo import UpdateOne

from intelligence.entity_resolution import Researcher, ResearcherIndex, high_confidence_links

MONGODB_URL = os.getenv("MONGODB_URL", "mongodb://localhost:27017")
DB_NAME = "listic_db"
HAL_API_URL = "https://api.archives-ouvertes.fr/search/"

# Field names verified against api.archives-ouvertes.fr; fields absent on a record are simply not returned.
HAL_FIELDS = (
    "halId_s,title_s,producedDateY_i,publicationDate_s,docType_s,authFullName_s,journalTitle_s,keyword_s,"
    "abstract_s,doiId_s,authIdHal_s,authOrcidIdExt_s,authFullNamePersonIDIDHal_fs,"
    "language_s,uri_s,structName_s,openAccess_bool"
)
BATCH_SIZE = 20       # researcher names per HAL query
PAGE_SIZE = 500       # documents per HAL request
MAX_ATTEMPTS = 3
RETRY_STATUS = {429, 500, 502, 503, 504}


@dataclass
class SyncResult:
    upserted: int = 0
    batches_total: int = 0
    batches_failed: int = 0
    errors: List[str] = field(default_factory=list)

    @property
    def status(self) -> str:
        if self.batches_total == 0 or self.batches_failed == self.batches_total:
            return "error"
        return "partial" if self.batches_failed else "completed"


def build_hal_params(names: Iterable[str], start: int = 0, rows: int = PAGE_SIZE) -> dict:
    author_queries = " OR ".join(f'"{name}"' for name in names)
    return {
        "q": f"authFullName_t:({author_queries})",
        "wt": "json",
        "fl": HAL_FIELDS,
        "rows": rows,
        "start": start,
        "sort": "docid asc",  # stable order so offsets do not skip or repeat records
    }


def match_listic_author_ids(doc_authors, researchers: List[dict]) -> List[str]:
    """Substring name match, unchanged from the previous worker; identity resolution is a separate step."""
    if isinstance(doc_authors, str):
        doc_authors = [doc_authors]
    matched = []
    for author in doc_authors or []:
        for r in researchers:
            if r["name"].lower() in author.lower():
                matched.append(r["_unique_id"])
                break
    return list(set(matched))


def attribute_authors(doc: dict, researchers: List[dict], index: Optional[ResearcherIndex] = None) -> List[dict]:
    """Legacy substring matches plus unambiguous exact-name matches; never removes a legacy link.

    Each entry lists the methods that produced it so added links can be audited or rolled back.
    """
    if index is None:
        index = ResearcherIndex(Researcher(r["_unique_id"], r["name"]) for r in researchers if r.get("name"))
    methods: dict = {}
    for rid in match_listic_author_ids(doc.get("authFullName_s", []), researchers):
        methods.setdefault(rid, []).append("legacy_substring")
    for link in high_confidence_links(doc, index):
        found = methods.setdefault(link.researcher_id, [])
        if link.reason.value not in found:
            found.append(link.reason.value)
    return [{"researcher_id": rid, "methods": m} for rid, m in sorted(methods.items())]


def prepare_upsert(
    doc: dict, researchers: List[dict], now: float, index: Optional[ResearcherIndex] = None
) -> Optional[UpdateOne]:
    hal_id = doc.get("halId_s")
    if not hal_id:
        return None
    links = attribute_authors(doc, researchers, index)
    doc["listic_author_ids"] = [link["researcher_id"] for link in links]
    doc["listic_author_links"] = links
    doc["last_synced"] = now
    return UpdateOne({"halId_s": hal_id}, {"$set": doc}, upsert=True)


async def _get_json(http_client: httpx.AsyncClient, params: dict) -> dict:
    for attempt in range(1, MAX_ATTEMPTS + 1):
        try:
            response = await http_client.get(HAL_API_URL, params=params, timeout=30.0)
            if response.status_code in RETRY_STATUS and attempt < MAX_ATTEMPTS:
                await asyncio.sleep(2 ** attempt)
                continue
            response.raise_for_status()
            return response.json()
        except httpx.TransportError:
            if attempt == MAX_ATTEMPTS:
                raise
            await asyncio.sleep(2 ** attempt)
    raise RuntimeError("unreachable")


async def fetch_hal_docs(http_client: httpx.AsyncClient, names: List[str]) -> List[dict]:
    docs: List[dict] = []
    start = 0
    while True:
        response = (await _get_json(http_client, build_hal_params(names, start))).get("response", {})
        page = response.get("docs", [])
        docs.extend(page)
        start += len(page)
        if not page or start >= response.get("numFound", 0):
            return docs


async def sync_hal_publications() -> SyncResult:
    """Sync and deduplicate HAL publications into the `publications` collection."""
    print("Starting HAL Synchronization Worker...")
    start_time = time.time()
    result = SyncResult()

    client = AsyncIOMotorClient(MONGODB_URL)
    try:
        db = client[DB_NAME]
        researchers = await db.researchers.find({}, {"name": 1, "_unique_id": 1}).to_list(length=1000)
        if not researchers:
            result.errors.append("no researchers in the database")
            return result

        print(f"Found {len(researchers)} researchers. Querying HAL...")
        index = ResearcherIndex(Researcher(r["_unique_id"], r["name"]) for r in researchers if r.get("name"))
        async with httpx.AsyncClient() as http_client:
            for i in range(0, len(researchers), BATCH_SIZE):
                batch = researchers[i:i + BATCH_SIZE]
                names = [r["name"] for r in batch if r.get("name")]
                if not names:
                    continue
                result.batches_total += 1
                try:
                    docs = await fetch_hal_docs(http_client, names)
                    now = time.time()
                    operations = [op for op in (prepare_upsert(d, researchers, now, index) for d in docs) if op]
                    if operations:
                        bulk = await db.publications.bulk_write(operations)
                        result.upserted += bulk.upserted_count + bulk.modified_count
                except Exception as e:
                    result.batches_failed += 1
                    result.errors.append(f"batch {i}-{i + BATCH_SIZE}: {e}")
                    print(f"Error processing batch {i}-{i + BATCH_SIZE}: {e}")
                await asyncio.sleep(1)  # rate limiting between batches
    finally:
        client.close()

    print(f"HAL Synchronization {result.status} in {time.time() - start_time:.2f}s. "
          f"Upserted/Modified {result.upserted} publications.")
    return result


if __name__ == "__main__":
    asyncio.run(sync_hal_publications())

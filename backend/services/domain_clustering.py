"""
Thematic domain clustering of LISTIC researchers.

Researchers are grouped into research domains from their cleaned HAL keywords
(TF-IDF -> LSA -> cosine agglomerative clustering). Doctoral students are not
clustered: they are placed as "stars" inside the domain of their supervisors,
or of the closest domain by keywords when no supervisor matches.
"""
import math
import re
import unicodedata
from collections import Counter, defaultdict
from datetime import datetime, timezone

import numpy as np
from sklearn.cluster import AgglomerativeClustering
from sklearn.decomposition import TruncatedSVD
from sklearn.feature_extraction import DictVectorizer
from sklearn.feature_extraction.text import TfidfTransformer
from sklearn.preprocessing import normalize

from intelligence.entity_resolution.names import normalize_title

PUB_FIELDS = {"_id": 0, "halId_s": 1, "title_s": 1, "uri_s": 1, "keyword_s": 1, "listic_author_ids": 1, "producedDateY_i": 1}
STOPWORDS = {
    "the", "and", "for", "with", "from", "into", "using", "based", "over", "under", "via", "towards", "toward",
    "of", "in", "on", "to", "an", "a", "by", "at", "as", "or", "its", "their", "de", "du", "des", "la", "le",
    "les", "un", "une", "et", "en", "pour", "par", "sur", "dans", "au", "aux", "avec", "sans", "sous", "vers",
}
GENERIC = {
    "data", "donnee", "system", "systeme", "method", "methode", "model", "modele", "approach", "approche",
    "analysis", "analyse", "application", "algorithm", "algorithme", "technique", "framework", "low", "max",
    "min", "new", "study", "etude", "paper", "use", "problem", "probleme", "result", "performance", "design",
    "evaluation", "network", "reseau", "learning", "apprentissage", "processing", "traitement", "large",
    "scale", "high", "time", "temps", "case", "cas", "multi", "equipe", "team",
}
# Canonical forms are singularised and accent-folded (see canon()).
SYNONYMS = {
    "ontologie": "ontology",
    "terminologie": "terminology",
    "apprentissage automatique": "machine learning",
    "apprentissage profond": "deep learning",
    "reseau de neurone": "neural network",
    "traitement du langage naturel": "nlp",
    "natural language processing": "nlp",
    "intelligence artificielle": "artificial intelligence",
    "fouille de donnee": "data mining",
    "donnee massive": "big data",
    "apprentissage par renforcement": "reinforcement learning",
    "systeme multi agent": "multi agent system",
    "multiagent system": "multi agent system",
    "teledetection": "remote sensing",
    "serie temporelle": "time series",
    "graphe": "graph",
    "agent": "multi agent system",
}

ROLE_WEIGHT = {"director": 1.0, "co_director": 0.8, "co_advisor": 0.6}
CLUSTER_MIN_SIM_FOR_MERGE = 0.3
STUDENT_MIN_SIM = 0.08


def fold(s: str) -> str:
    s = unicodedata.normalize("NFKD", (s or "").lower().strip())
    return "".join(c for c in s if not unicodedata.combining(c))


def normalize_name(s: str) -> str:
    return fold(s)


def name_key(s: str) -> str:
    """Order-insensitive key so 'David AMITRANO' and 'Amitrano David' match exactly."""
    toks = re.findall(r"[a-z0-9]+", fold(s))
    return " ".join(sorted(toks))


def _singular(tok: str) -> str:
    if len(tok) > 3 and tok.endswith("s") and not tok.endswith(("ss", "us", "is")):
        return tok[:-1]
    return tok


def canon(raw: str):
    """Return a canonical keyword key, or None if the keyword is noise."""
    if not raw or len(raw) > 70:
        return None
    s = re.sub(r"[-_/'\u2019]", " ", fold(raw))  # elisions (d'equipe) must not fuse into one token
    s = re.sub(r"[^a-z0-9 ]", "", s)
    toks = [_singular(t) for t in s.split() if len(t) > 1]
    if not toks or len(toks) > 5:
        return None
    key = " ".join(toks)
    key = SYNONYMS.get(key, key)
    toks = key.split()
    if len(key) < 3 or key in GENERIC:
        return None
    if all(t in STOPWORDS or t in GENERIC for t in toks):
        return None
    if any(t.isdigit() and len(t) >= 3 for t in toks):
        return None
    return key


def _word_features(key: str):
    toks = key.split()
    if len(toks) < 2:
        return []
    return [t for t in toks if len(t) >= 4 and not t.isdigit() and t not in STOPWORDS and t not in GENERIC]


def _split_keywords(value):
    if not value:
        return []
    items = value if isinstance(value, list) else [value]
    out = []
    for it in items:
        if isinstance(it, str):
            out.extend(p.strip() for p in re.split(r"[;|]", it) if p.strip())
    return out


class _Vocab:
    """Tracks the most frequent surface form of each canonical keyword."""

    def __init__(self):
        self.surface = defaultdict(Counter)

    def add(self, key, raw):
        self.surface[key][raw.strip()] += 1

    def display(self, key):
        if key not in self.surface:
            return key.capitalize()
        best = self.surface[key].most_common(1)[0][0]
        return best if any(c.isupper() for c in best) else best.capitalize()


def _feature_counts(raw_keywords, vocab, extra_words=()):
    counts = Counter()
    for raw in raw_keywords:
        key = canon(raw)
        if not key:
            continue
        vocab.add(key, raw)
        counts["p:" + key] += 1
        for w in _word_features(key):
            counts["w:" + w] += 1
    for w in extra_words:
        counts["w:" + w] += 1
    return counts


def _weights(counts):
    return {f: (math.log1p(c) if f.startswith("p:") else 0.5 * math.log1p(c)) for f, c in counts.items()}


def _subject_words(text):
    toks = re.findall(r"[a-z]{4,}", fold(text or ""))
    return [_singular(t) for t in toks if t not in STOPWORDS and t not in GENERIC]


def _supervisor_names(doc):
    out = []
    for field in ("director", "co_director", "co_advisor"):
        if doc.get(field):
            out.append((doc[field], field))
    for cd in doc.get("co_directors") or []:
        name = cd.get("name") if isinstance(cd, dict) else cd
        if name:
            out.append((name, "co_director"))
    return out


def _feature_label(feat, vocab):
    kind, _, key = feat.partition(":")
    return vocab.display(key) if kind == "p" else key.capitalize()


def _pick_terms(scores, feat_names, vocab, limit):
    """Highest scoring features, skipping near-duplicates (token overlap)."""
    chosen, chosen_tokens = [], []
    for idx in np.argsort(scores)[::-1]:
        if scores[idx] <= 0 or len(chosen) >= limit:
            break
        feat = feat_names[idx]
        toks = set(feat.partition(":")[2].split())
        if any(len(toks & t) / max(1, len(toks | t)) >= 0.5 for t in chosen_tokens):
            continue
        chosen.append((feat, float(scores[idx])))
        chosen_tokens.append(toks)
    return [(f, w, _feature_label(f, vocab)) for f, w in chosen]


def _cluster_name(labels):
    labels = [l for l in labels if l]
    if not labels:
        return "Thème mixte"
    name = " · ".join(labels[:2])
    if len(labels) > 2 and len(name) + len(labels[2]) <= 42:
        name += " · " + labels[2]
    return name


async def perform_clustering(db, granularity: float, researcher_ids: list = None,
                             start_year: int = None, end_year: int = None):
    """
    granularity: 0 -> one broad domain, 1 -> about one domain per two researchers.
    researcher_ids: optional subset (members and the students they supervise).
    start_year, end_year: optional inclusive range on the publication year.
    """
    selected = set(researcher_ids) if researcher_ids else None

    all_people = await db.researchers.find(
        {}, {"_id": 0, "_unique_id": 1, "name": 1, "category": 1}
    ).to_list(2000)
    by_key = {}
    for p in all_people:
        by_key.setdefault(name_key(p["name"]), p["_unique_id"])
    people_by_id = {p["_unique_id"]: p for p in all_people}

    is_student_cat = lambda p: "doctorant" in fold(p.get("category", ""))
    researchers = [
        p for p in all_people
        if not is_student_cat(p) and (selected is None or p["_unique_id"] in selected)
    ]

    pubs = await db.publications.find({}, PUB_FIELDS).to_list(50000)
    year_bounds = _year_bounds(pubs)
    pubs = [p for p in pubs if _in_year_range(p, start_year, end_year)]
    projects = await db.projects.find({}, {"_id": 0}).to_list(500)
    author_pubs = defaultdict(list)
    for pub in pubs:
        for aid in pub.get("listic_author_ids") or []:
            author_pubs[aid].append(_split_keywords(pub.get("keyword_s")))

    docs = await db.doctorants.find({}, {"_id": 0}).to_list(1000)

    vocab = _Vocab()

    # Researcher feature counters. Thesis subjects of supervised students enrich the supervisor profile.
    sup_students = defaultdict(list)
    for doc in docs:
        for nm, _role in _supervisor_names(doc):
            rid = by_key.get(name_key(nm))
            if rid:
                sup_students[rid].append(doc)

    rows, row_people = [], []
    unclassified = []
    for p in researchers:
        rid = p["_unique_id"]
        counts = Counter()
        for kws in author_pubs.get(rid, []):
            counts.update(_feature_counts(kws, vocab))
        for doc in sup_students.get(rid, []):
            counts.update(_feature_counts(
                (doc.get("hal_data") or {}).get("keywords") or [], vocab, _subject_words(doc.get("Sujet"))
            ))
        pub_count = len(author_pubs.get(rid, []))
        info = {"id": rid, "name": p["name"], "category": p.get("category"), "pub_count": pub_count}
        if sum(1 for f in counts if f.startswith("p:")) < 2:
            unclassified.append(info)
            continue
        rows.append(_weights(counts))
        row_people.append(info)

    empty = {
        "granularity": granularity, "total_clusters": 0, "total_researchers": 0, "total_students": 0,
        "clusters": [], "bridges": [], "unclassified": unclassified, "unassigned_students": [],
        "collaborations": [], "projects": [],
        "meta": _meta(pubs, start_year, end_year, year_bounds, 0),
    }
    if not rows:
        return empty

    dv = DictVectorizer(sparse=True)
    X = dv.fit_transform(rows)
    df = np.asarray((X > 0).sum(axis=0)).ravel()
    n = X.shape[0]
    keep = np.where((df >= 2) & (df <= max(2, 0.5 * n)))[0]
    feat_all = np.array(dv.get_feature_names_out())
    if keep.size < 2 or n < 3:
        return await _single_cluster(empty, row_people, granularity, pubs)

    Xk = X[:, keep]
    feat_names = feat_all[keep]
    tfidf = TfidfTransformer(norm="l2", smooth_idf=True)
    Xt = tfidf.fit_transform(Xk)

    nz = np.asarray(Xt.sum(axis=1)).ravel() > 0
    if nz.sum() < 3:
        return await _single_cluster(empty, row_people, granularity, pubs)
    if not nz.all():
        for info, ok in zip(row_people, nz):
            if not ok:
                unclassified.append(info)
        Xt = Xt[nz]
        row_people = [i for i, ok in zip(row_people, nz) if ok]
        rows = [r for r, ok in zip(rows, nz) if ok]
        n = len(row_people)

    n_comp = max(2, min(15, Xt.shape[1] - 1, n - 1))
    svd = TruncatedSVD(n_components=n_comp, random_state=0)
    Z = normalize(svd.fit_transform(Xt))

    k_max = max(2, n // 2)
    k = int(np.clip(1 + round(float(granularity) * (k_max - 1)), 1, n))
    labels = np.zeros(n, dtype=int) if k == 1 else AgglomerativeClustering(
        n_clusters=k, metric="cosine", linkage="average"
    ).fit_predict(Z)

    labels = _merge_singletons(Z, labels)

    groups = defaultdict(list)
    for i, lab in enumerate(labels):
        groups[int(lab)].append(i)
    ordered = sorted(groups.values(), key=len, reverse=True)

    centroids = np.vstack([normalize(Z[idx].mean(axis=0, keepdims=True)) for idx in ordered])
    global_mean = np.asarray(Xt.mean(axis=0)).ravel()
    Xt_csr = Xt.tocsr()

    cluster_of = {}
    clusters = []
    cluster_terms = []
    for cid, idx in enumerate(ordered):
        sub = Xt_csr[idx]
        mean = np.asarray(sub.mean(axis=0)).ravel()
        coverage = np.asarray((sub > 0).mean(axis=0)).ravel()
        scores = (mean - 0.5 * global_mean) * np.sqrt(coverage)
        scores = scores * np.array([1.2 if f.startswith("p:") else 1.0 for f in feat_names])
        if len(idx) > 1:
            scores = np.where(coverage * len(idx) >= 2, scores, 0)
        terms = _pick_terms(scores, feat_names, vocab, 8)
        cluster_terms.append(terms)

        members = []
        for i in idx:
            info = dict(row_people[i])
            row = Xt_csr[i]
            order = np.argsort(row.toarray().ravel())[::-1]
            kws = []
            for j in order:
                if row[0, j] <= 0 or len(kws) >= 5:
                    break
                if feat_names[j].startswith("p:"):
                    kws.append(vocab.display(feat_names[j][2:]))
            sims = centroids @ Z[i]
            own = float(sims[cid])
            others = [(c, float(s)) for c, s in enumerate(sims) if c != cid]
            sec = max(others, key=lambda t: t[1]) if others else None
            info.update({"keywords": kws, "fit": round(own, 2), "secondary": None})
            if sec and sec[1] >= 0.2 and sec[1] >= 0.75 * own:
                info["secondary"] = {"cluster_id": sec[0], "score": round(sec[1], 2)}
            members.append(info)
            cluster_of[info["id"]] = cid

        cohesion = float(np.mean(Z[idx] @ centroids[cid])) if len(idx) > 1 else 1.0
        clusters.append({
            "cluster_id": cid,
            "name": _cluster_name([t[2] for t in terms]),
            "keywords": [t[2] for t in terms],
            "keyword_weights": [round(t[1], 3) for t in terms],
            "size": len(members),
            "cohesion": round(cohesion, 2),
            "members": sorted(members, key=lambda m: -m["pub_count"]),
            "students": [],
        })

    students, unassigned = _place_students(
        docs, all_people, people_by_id, by_key, author_pubs, selected,
        cluster_of, clusters, centroids, dv, keep, tfidf, svd, vocab,
    )
    for st in students:
        clusters[st["cluster_id"]]["students"].append(st)
    for c in clusters:
        c["student_count"] = len(c["students"])
        c.update(_domain_stats([m["id"] for m in c["members"]], pubs))

    collaborations, cross_domain = _collaborations(pubs, cluster_of)
    _add_suggestions(clusters, row_people, Z, rows, collaborations, vocab)

    return {
        "granularity": granularity,
        "total_clusters": len(clusters),
        "total_researchers": sum(c["size"] for c in clusters),
        "total_students": len(students),
        "clusters": clusters,
        "bridges": _bridges(clusters, centroids, cluster_terms, cross_domain),
        "unclassified": unclassified,
        "unassigned_students": unassigned,
        "collaborations": collaborations,
        "projects": _project_links(projects, by_key, cluster_of),
        "meta": _meta(pubs, start_year, end_year, year_bounds, int(keep.size)),
    }


async def _single_cluster(empty, row_people, granularity, pubs):
    members = [{**p, "keywords": [], "fit": 1.0, "secondary": None, "suggestions": []} for p in row_people]
    cluster = {
        "cluster_id": 0, "name": "LISTIC", "keywords": [], "keyword_weights": [], "size": len(members),
        "cohesion": 1.0, "members": members, "students": [], "student_count": 0,
        **_domain_stats([m["id"] for m in members], pubs),
    }
    return {**empty, "granularity": granularity, "total_clusters": 1, "total_researchers": len(members),
            "clusters": [cluster]}


def _merge_singletons(Z, labels):
    labels = labels.copy()
    for _ in range(2):
        ids = sorted(set(labels))
        if len(ids) < 3:
            break
        cents = {c: normalize(Z[labels == c].mean(axis=0, keepdims=True))[0] for c in ids}
        sizes = {c: int((labels == c).sum()) for c in ids}
        changed = False
        for c in ids:
            if sizes[c] != 1:
                continue
            best, best_sim = None, -1.0
            for o in ids:
                if o == c:
                    continue
                s = float(cents[c] @ cents[o])
                if s > best_sim:
                    best, best_sim = o, s
            if best is not None and best_sim >= CLUSTER_MIN_SIM_FOR_MERGE:
                labels[labels == c] = best
                changed = True
        if not changed:
            break
    return labels


def _place_students(docs, all_people, people_by_id, by_key, author_pubs, selected,
                    cluster_of, clusters, centroids, dv, keep, tfidf, svd, vocab):
    doc_by_id = {d.get("_unique_id"): d for d in docs}
    doc_by_key = {name_key(d.get("name", "")): d for d in docs}

    # Each student = a doctorants-collection doc, or a doctorant-category researcher without one.
    entries = list(docs)
    for p in all_people:
        if "doctorant" in fold(p.get("category", "")) and p["_unique_id"] not in doc_by_id \
                and name_key(p["name"]) not in doc_by_key:
            entries.append({"_unique_id": p["_unique_id"], "name": p["name"], "status": "active"})

    placed, unassigned = [], []
    for doc in entries:
        sid = doc.get("_unique_id")
        sups, votes, external = [], defaultdict(float), []
        for nm, role in _supervisor_names(doc):
            rid = by_key.get(name_key(nm))
            if rid and rid in cluster_of and rid != sid:
                cid = cluster_of[rid]
                votes[cid] += ROLE_WEIGHT.get(role, 0.6)
                sups.append({"id": rid, "name": people_by_id[rid]["name"], "role": role, "cluster_id": cid})
            else:
                external.append(nm)

        if selected is not None and sid not in selected and not any(s["id"] in selected for s in sups):
            continue

        counts = Counter()
        hal_kw = (doc.get("hal_data") or {}).get("keywords") or []
        counts.update(_feature_counts(hal_kw, vocab, _subject_words(doc.get("Sujet"))))
        for kws in author_pubs.get(sid, []):
            counts.update(_feature_counts(kws, vocab))
        vec = None
        if counts:
            xv = tfidf.transform(dv.transform([_weights(counts)])[:, keep])
            if xv.sum() > 0:
                vec = normalize(svd.transform(xv))[0]

        assigned_by = None
        cid = None
        if votes:
            top = max(votes.values())
            tied = [c for c, v in votes.items() if abs(v - top) < 1e-9]
            cid = tied[0] if len(tied) == 1 or vec is None else max(tied, key=lambda c: float(centroids[c] @ vec))
            assigned_by = "supervisor"
        elif vec is not None:
            sims = centroids @ vec
            best = int(np.argmax(sims))
            if sims[best] >= STUDENT_MIN_SIM:
                cid, assigned_by = best, "keywords"

        top_kw = [vocab.display(f[2:]) for f, _ in counts.most_common() if f.startswith("p:")][:4]
        student = {
            "id": sid,
            "name": doc.get("name"),
            "subject": (doc.get("Sujet") or "") if doc.get("Sujet") not in ("Non trouve", "Non trouvé", "Mots-clefs") else "",
            "theme": doc.get("Theme"),
            "status": doc.get("status"),
            "start_date": doc.get("start_date"),
            "defense_date": doc.get("defense_date"),
            "keywords": top_kw,
            "supervisors": sups,
            "external_supervisors": external,
            "cluster_id": cid,
            "assigned_by": assigned_by,
        }
        if cid is None:
            unassigned.append(student)
        else:
            placed.append(student)
    return placed, unassigned


def _bridges(clusters, centroids, cluster_terms, cross_domain=None):
    cross_domain = cross_domain or {}
    out = []
    term_sets = [{t[0] for t in terms} for terms in cluster_terms]
    for i in range(len(clusters)):
        for j in range(i + 1, len(clusters)):
            sim = max(0.0, float(centroids[i] @ centroids[j]))
            shared = [t[2] for t in cluster_terms[i] if t[0] in term_sets[j]]
            people = [
                {"id": m["id"], "name": m["name"], "from_cluster": a}
                for a, b in ((i, j), (j, i))
                for m in clusters[a]["members"]
                if m["secondary"] and m["secondary"]["cluster_id"] == b
            ]
            copubs = cross_domain.get((i, j), 0)
            if sim < 0.25 and not shared and not people and not copubs:
                continue
            out.append({
                "cluster_a_id": i, "cluster_b_id": j,
                "cluster_a_name": clusters[i]["name"], "cluster_b_name": clusters[j]["name"],
                "similarity": round(sim * 100, 1),
                "copublications": copubs,
                "common_keywords": shared[:6],
                "bridge_members": people[:8],
            })
    return out


# ── Lab-facing context: output, collaborations, projects, suggestions, provenance ──
SUGGESTION_MIN_SIM = 0.35
SUGGESTION_LIMIT = 3
RECENT_PUBLICATIONS = 6
CAVEATS = [
    "Les domaines sont calculés uniquement à partir des mots-clés HAL des publications attribuées aux chercheurs.",
    "Les liens auteur-publication ne sont pas tous validés : certains peuvent être faux ou manquants.",
    "Un domaine décrit une proximité thématique, pas une équipe ni une évaluation de personnes.",
]


def _pub_year(pub):
    year = pub.get("producedDateY_i")
    return year if isinstance(year, int) and not isinstance(year, bool) else None


def _pub_title(pub):
    title = pub.get("title_s")
    if isinstance(title, list):
        title = title[0] if title else ""
    return title or ""


def _pub_key(pub):
    """Same title (any case, accent or punctuation) counts once: HAL holds duplicate records."""
    return normalize_title(_pub_title(pub)) or pub.get("halId_s")


def _in_year_range(pub, start_year, end_year):
    if start_year is None and end_year is None:
        return True
    year = _pub_year(pub)
    if year is None:
        return False
    return (start_year is None or year >= start_year) and (end_year is None or year <= end_year)


def _year_bounds(pubs):
    years = [y for p in pubs if p.get("listic_author_ids") and (y := _pub_year(p))]
    return [min(years), max(years)] if years else None


def _domain_stats(member_ids, pubs):
    """Distinct publications signed by at least one member, by year, with the latest ones."""
    members = set(member_ids)
    seen, by_year, recent = set(), Counter(), []
    for pub in pubs:
        if not members.intersection(pub.get("listic_author_ids") or ()):
            continue
        key = _pub_key(pub)
        if key in seen:
            continue
        seen.add(key)
        year = _pub_year(pub)
        if year:
            by_year[year] += 1
        recent.append({"id": pub.get("halId_s"), "title": _pub_title(pub), "year": year, "url": pub.get("uri_s")})
    recent.sort(key=lambda r: (-(r["year"] or 0), r["title"]))
    return {
        "pub_count": len(seen),
        "by_year": {str(y): n for y, n in sorted(by_year.items())},
        "recent_publications": recent[:RECENT_PUBLICATIONS],
    }


def _collaborations(pubs, cluster_of):
    """Co-publication counts per researcher pair, and per domain pair (publications signed in both)."""
    pairs = defaultdict(lambda: {"keys": set(), "last_year": None})
    cross = defaultdict(set)
    for pub in pubs:
        ids = sorted({a for a in pub.get("listic_author_ids") or () if a in cluster_of})
        if len(ids) < 2:
            continue
        key, year = _pub_key(pub), _pub_year(pub)
        for i, a in enumerate(ids):
            for b in ids[i + 1:]:
                rec = pairs[(a, b)]
                rec["keys"].add(key)
                if year and (rec["last_year"] is None or year > rec["last_year"]):
                    rec["last_year"] = year
                if cluster_of[a] != cluster_of[b]:
                    cross[tuple(sorted((cluster_of[a], cluster_of[b])))].add(key)
    collaborations = [
        {"a": a, "b": b, "count": len(rec["keys"]), "last_year": rec["last_year"]}
        for (a, b), rec in pairs.items()
    ]
    collaborations.sort(key=lambda c: (-c["count"], c["a"], c["b"]))
    return collaborations, {pair: len(keys) for pair, keys in cross.items()}


def _add_suggestions(clusters, row_people, Z, rows, collaborations, vocab):
    """Thematically close researchers who share keywords but have no co-publication yet (leads, not scores)."""
    copublished = {(c["a"], c["b"]) for c in collaborations} | {(c["b"], c["a"]) for c in collaborations}
    index = {p["id"]: i for i, p in enumerate(row_people)}
    keysets = [{f[2:] for f in r if f.startswith("p:")} for r in rows]
    sims = Z @ Z.T
    cluster_name = {m["id"]: c["name"] for c in clusters for m in c["members"]}
    for cluster in clusters:
        for member in cluster["members"]:
            i = index[member["id"]]
            found = []
            for j, other in enumerate(row_people):
                if j == i or (member["id"], other["id"]) in copublished or float(sims[i, j]) < SUGGESTION_MIN_SIM:
                    continue
                shared = keysets[i] & keysets[j]
                if not shared:
                    continue  # no shared keyword, no evidence, no suggestion
                shared = sorted(shared, key=lambda k: -(rows[i].get("p:" + k, 0) + rows[j].get("p:" + k, 0)))
                found.append({
                    "id": other["id"], "name": other["name"], "similarity": round(float(sims[i, j]) * 100),
                    "shared_keywords": [vocab.display(k) for k in shared[:4]],
                    "domain": cluster_name.get(other["id"]),
                })
            found.sort(key=lambda s: (-s["similarity"], s["name"]))
            member["suggestions"] = found[:SUGGESTION_LIMIT]


def _project_links(projects, by_key, cluster_of):
    """Projects that include at least one researcher on the map, with the domains they span."""
    out = []
    for proj in projects:
        ids, other = [], 0
        for name in proj.get("members") or []:
            rid = by_key.get(name_key(name))
            if rid in cluster_of:
                if rid not in ids:
                    ids.append(rid)
            else:
                other += 1
        if not ids:
            continue
        out.append({
            "id": proj.get("_unique_id"), "name": proj.get("NOM"), "type": proj.get("type"),
            "period": proj.get("PÉRIODE"), "funders": proj.get("FINANCEURS"),
            "member_ids": ids, "cluster_ids": sorted({cluster_of[i] for i in ids}), "other_members": other,
        })
    out.sort(key=lambda p: p["name"] or "")
    return out


def _meta(pubs, start_year, end_year, year_bounds, features):
    attributed = [p for p in pubs if p.get("listic_author_ids")]
    return {
        "kind": "derived_metric",
        "method": "TF-IDF + LSA + clustering agglomératif (cosinus)",
        "formula": "cohérence = moyenne des similarités cosinus des membres au centroïde du domaine",
        "sources": ["HAL (mots-clés et auteurs des publications)", "Base LISTIC (chercheurs, doctorants, projets)"],
        "computed_at": datetime.now(timezone.utc).isoformat(),
        "year_range": [start_year, end_year],
        "year_bounds": year_bounds,
        "publications_in_scope": len(attributed),
        "publications_with_keywords": sum(1 for p in attributed if p.get("keyword_s")),
        "features": features,
        "caveats": CAVEATS,
    }

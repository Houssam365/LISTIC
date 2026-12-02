import { Handle, Position } from '@xyflow/react';
import { nodeTypeLabel } from '../lib/networkTypes';

// Flat node: surface, 1px rule, colour as a left marker; type is written as text.
export default function GraphCustomNode({ data, selected }) {
    const { color = '#1F6B46', label = 'Nœud', type = 'default' } = data;

    return (
        <div
            className={`min-w-[150px] max-w-[210px] rounded-lg border bg-surface px-3 py-2 text-left ${selected ? 'border-2 border-action' : 'border-control'}`}
            style={{ borderLeftWidth: 6, borderLeftColor: color }}
        >
            {type !== 'root' && <Handle type="target" position={Position.Left} className="!h-2 !w-2 !border-0 !bg-muted" />}
            <p className="meta">{nodeTypeLabel(type)}</p>
            <p className="break-words text-sm font-semibold leading-tight text-ink line-clamp-3">{label}</p>
            {data.subLabel && <p className="truncate text-sm text-ink-2">{data.subLabel}</p>}
            <Handle type="source" position={Position.Right} className="!h-2 !w-2 !border-0 !bg-muted" />
        </div>
    );
}

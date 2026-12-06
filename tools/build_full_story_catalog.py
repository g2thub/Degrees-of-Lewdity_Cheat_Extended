#!/usr/bin/env python3
"""Generate the full user-facing story catalog from the 453-node worklist."""
from __future__ import annotations
import argparse, json, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
KEEP = {
    'dol-0.5.10.12:dance-studio:dancing-lesson': 'CEStoryB1DancingLesson',
    'dol-0.5.10.12:dance-studio:heel-lesson': 'CEStoryD1HeelLesson',
    'dol-0.5.10.12:dance-studio:yoga-class': 'CEStoryB2YogaClass',
    'dol-0.5.10.12:soup-kitchen:maths-help': 'CEStoryC1SoupKitchenMaths',
    'dol-0.5.10.12:market:stall-rent': 'CEStoryD2StallRent',
}

def load(path): return json.loads(path.read_text(encoding='utf-8'))
def title_zh(title): return title
def requirements(node):
    result=[]
    for index, item in enumerate(node.get('requirements') or []):
        if not isinstance(item, dict): continue
        result.append({
            'id': str(item.get('id') or f'requirement-{index+1}'),
            'action': str(item.get('action') or item.get('kind') or 'source-condition'),
        })
    return result

def build(root=ROOT):
    work = load(root/'data/story-node-worklist-0.5.10.12.json')
    series = {x['seriesKey']: x for x in load(root/'data/story-series-catalog-0.5.10.12.json')['series']}
    if len(work.get('nodes') or []) != 453 or len(series) != 99:
        raise ValueError('full catalog requires the pinned 453-node / 99-series inventory')
    ids=[node.get('eventId') for node in work['nodes']]
    if len(set(ids)) != len(ids) or any(not value for value in ids):
        raise ValueError('full catalog requires unique non-empty eventIds')
    events=[]
    for n in work['nodes']:
        risk=n['riskLevel']
        events.append({
            'eventId': n['eventId'], 'seriesId': n['seriesKey'],
            'seriesTitle': series[n['seriesKey']]['title'],
            'seriesTitleZhCN': series[n['seriesKey']]['title'],
            'seriesCategory': series[n['seriesKey']].get('category',''),
            'title': n['title'], 'titleZhCN': title_zh(n['title']),
            'gameVersion': work['gameVersion'], 'entryPassage': n['naturalSource'],
            'storyStart': n['storyStart'], 'riskLevel': risk,
            'importance': ('major' if series[n['seriesKey']].get('category') == 'Character and Relationship Series' else 'minor'),
            'adaptationStatus': n.get('adaptationStatus') or 'candidate',
            'adapterKey': KEEP.get(n['eventId'], 'CEStoryDirectEntry'),
            'requiresConfirmation': risk in {'R2','R3'},
            'directEntry': n['eventId'] not in KEEP,
            'requirements': requirements(n),
        })
    if {event['seriesId'] for event in events} != set(series):
        raise ValueError('full catalog does not cover all 99 series')
    return {'schemaVersion':1,'catalogMode':'full-direct-entry','gameVersion':work['gameVersion'],
            'events':events}

def _is_schema_v2_catalog(path):
    if not path.is_file():
        return False
    try:
        data = json.loads(path.read_text(encoding='utf-8'))
    except (OSError, json.JSONDecodeError):
        return False
    return isinstance(data, dict) and data.get('schemaVersion') == 2

def main(argv=None):
    p=argparse.ArgumentParser()
    p.add_argument('--root',type=Path,default=ROOT)
    p.add_argument('--check',action='store_true')
    p.add_argument('--force-legacy-v1',action='store_true',help='explicitly allow overwriting Schema v2 or default-root story-events.json with retired v1 catalog')
    a=p.parse_args(argv)
    out=a.root/'story-events.json'
    if not a.check:
        is_default_root = a.root.resolve() == ROOT.resolve()
        if (is_default_root or _is_schema_v2_catalog(out)) and not a.force_legacy_v1:
            print(
                f'refusing to overwrite Schema v2 / default-root catalog at {out} with retired 0.5.10.12 legacy v1 builder; pass --force-legacy-v1 or an external --root',
                file=sys.stderr,
            )
            return 2
    payload=json.dumps(build(a.root),ensure_ascii=False,indent=2)+'\n'
    if a.check:
        if not out.is_file() or out.read_text(encoding='utf-8') != payload: print('full catalog stale'); return 1
        print('full catalog current: 453 events'); return 0
    out.write_text(payload,encoding='utf-8'); print('generated full catalog: 453 events')
    return 0
if __name__=='__main__': raise SystemExit(main())

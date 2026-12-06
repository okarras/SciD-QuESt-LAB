#!/usr/bin/env python3
"""
Slim a rescored evaluation results file for publishing on the demo site.

Drops the assembled prompts and raw/parsed model responses (in batch mode the
user prompt is the full extracted paper text, duplicated on every question),
and keeps token usage + system prompt only on the first question of each paper
(batch mode = one LLM call per paper, so usage would otherwise be counted ~11x).
Scores are kept at full precision so strict-threshold results match compare.py.

Usage:
    python3 scripts/slim_results.py results-gpt56luna-full751-rescored.json \
        public/benchmarks/full751/results-gpt56luna-full751.json
"""
src, dst = sys.argv[1], sys.argv[2]
d = json.load(open(src))
cfg = d.get('configuration', {}); cfg.pop('templatePath', None)
out = {'timestamp': d.get('timestamp'), 'configuration': cfg, 'summary': d.get('summary'), 'results': []}
dup_tokens = 0
for p in d['results']:
    qs = []
    seen_call = False
    for q in p.get('questions', []):
        li = q.get('llmInteraction') or {}
        nq = {k: q[k] for k in ('questionId','questionText','questionType','prediction','suggestions','groundTruth','success','confidence','processingTime','error','metadata','metrics','_sentinel') if k in q}
        m = nq.get('metrics')
        if m:
            for s in m.get('suggestions', []):
                s.pop('text', None)
        # batch mode: one LLM call per paper, usage duplicated on every question -> keep on first only
        nli = {k: li[k] for k in ('requestTimestamp','responseTimestamp') if k in li}
        if li.get('totalTokens') and not seen_call:
            for k in ('promptTokens','responseTokens','totalTokens'): nli[k] = li.get(k)
            if li.get('systemPrompt') and not li['systemPrompt'].startswith('(see'): nli['systemPrompt'] = li['systemPrompt']
            seen_call = True
        elif li.get('totalTokens'): dup_tokens += 1
        if nli: nq['llmInteraction'] = nli
        qs.append(nq)
    np_ = {k: p[k] for k in ('paperId','title','pdfMetadata','processingTime','error') if k in p}
    np_['questions'] = qs
    out['results'].append(np_)
json.dump(out, open(dst, 'w'), separators=(',', ':'), ensure_ascii=False)
print(dst, 'dup-token records dropped:', dup_tokens)

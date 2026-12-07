#!/usr/bin/env python3
"""
Slim a rescored evaluation results file for publishing on the demo site.

We do NOT have the right to republish the papers, so nothing extracted from a
PDF may leave this script:
  * prompts, raw/parsed responses and the whole llmInteraction text are dropped
    (the user prompt is the extracted paper text);
  * evidence excerpts (verbatim quotes) are dropped, only page numbers are kept;
  * model answers are capped at MAX_ANSWER characters (long answers are lists of
    research questions copied from the paper);
  * pdfPath / templatePath (local machine paths) are dropped.
Scores (metrics) are kept at full precision so strict-threshold results match
compare.py. Token usage is kept once per LLM call: batch mode makes one call per
paper (usage is repeated on every question), per-question mode one call per
question. The system prompt (our own template, no paper text) is kept on the
first call of each paper.

A final leak check refuses to write the output if a forbidden key or any long
free text survives.

Usage:
    python3 scripts/slim_results.py <rescored.json> <public/benchmarks/.../out.json>
"""
import json
import sys

MAX_ANSWER = 500   # cap for model answers (prediction / suggestion text)
MAX_TEXT = 1000    # leak check: longest string allowed outside the allow-list
FORBIDDEN_KEYS = {'excerpt', 'fullPrompt', 'userPrompt', 'prompt', 'rawResponse', 'response',
                  'parsedResponse', 'pdfContent', 'content', 'text_content', 'pdfPath', 'templatePath'}
# our own system prompt, and ORKG ground-truth annotations (open dataset, not extracted from the PDF)
LONG_OK = ('.systemPrompt', '.groundTruth')

Q_KEYS = ('questionId', 'questionText', 'questionType', 'prediction', 'suggestions', 'groundTruth', 'success',
          'confidence', 'processingTime', 'error', 'metadata', 'metrics', '_sentinel')
META_KEYS = ('promptLength', 'pdfContentLength', 'backendDuration')
PAPER_KEYS = ('paperId', 'title', 'processingTime', 'error')
PDF_META_KEYS = ('filename', 'totalPages', 'totalWords', 'averageWordsPerPage')
capped = 0


def cap(v):
    """Cap model-answer strings (recursively for list answers)."""
    global capped
    if isinstance(v, str) and len(v) > MAX_ANSWER:
        capped += 1
        return v[:MAX_ANSWER].rstrip() + ' …'
    if isinstance(v, list):
        return [cap(x) for x in v]
    return v


def slim_suggestion(s):
    out = {k: s[k] for k in ('position', 'confidence') if k in s}
    out['text'] = cap(s.get('text'))
    out['evidence'] = [{'pageNumber': e.get('pageNumber')} for e in (s.get('evidence') or []) if isinstance(e, dict)]
    return out


def slim(d):
    cfg = {k: v for k, v in (d.get('configuration') or {}).items() if k not in ('templatePath', 'backendUrl')}
    out = {'timestamp': d.get('timestamp'), 'configuration': cfg,
           'summary': d.get('rescored_summary') or d.get('summary'), 'results': []}
    dup_calls = 0
    for p in d['results']:
        seen_calls = set()
        sys_prompt_kept = False
        qs = []
        for q in p.get('questions', []):
            li = q.get('llmInteraction') or {}
            nq = {k: q[k] for k in Q_KEYS if k in q}
            if 'metadata' in nq:
                nq['metadata'] = {k: v for k, v in (nq['metadata'] or {}).items() if k in META_KEYS}
            if 'prediction' in nq:
                nq['prediction'] = cap(nq['prediction'])
            nq['suggestions'] = [slim_suggestion(s) for s in (q.get('suggestions') or []) if isinstance(s, dict)]
            if nq.get('metrics'):
                m = dict(nq['metrics'])
                m['suggestions'] = [{k: v for k, v in s.items() if k != 'text'} for s in m.get('suggestions', [])]
                nq['metrics'] = m
            nli = {k: li[k] for k in ('requestTimestamp', 'responseTimestamp') if k in li}
            call_id = li.get('requestTimestamp') or id(li)
            if li.get('totalTokens'):
                if call_id in seen_calls:
                    dup_calls += 1
                else:
                    seen_calls.add(call_id)
                    for k in ('promptTokens', 'responseTokens', 'totalTokens'):
                        nli[k] = li.get(k)
                    sp = li.get('systemPrompt')
                    if sp and not sys_prompt_kept and not sp.startswith('(see'):
                        nli['systemPrompt'] = sp
                        sys_prompt_kept = True
            if nli:
                nq['llmInteraction'] = nli
            qs.append(nq)
        np_ = {k: p[k] for k in PAPER_KEYS if k in p}
        if p.get('pdfMetadata'):
            np_['pdfMetadata'] = {k: v for k, v in p['pdfMetadata'].items() if k in PDF_META_KEYS}
        np_['questions'] = qs
        out['results'].append(np_)
    return out, dup_calls


def check(o, path=''):
    if isinstance(o, dict):
        for k, v in o.items():
            if k in FORBIDDEN_KEYS:
                sys.exit(f'refusing to publish: forbidden key {path}.{k}')
            check(v, f'{path}.{k}')
    elif isinstance(o, list):
        for v in o:
            check(v, path + '[]')
    elif isinstance(o, str) and len(o) > MAX_TEXT and not path.endswith(LONG_OK):
        sys.exit(f'refusing to publish: {len(o)}-char string at {path}')


if __name__ == '__main__':
    src, dst = sys.argv[1], sys.argv[2]
    out, dup = slim(json.load(open(src)))
    check(out)
    json.dump(out, open(dst, 'w'), separators=(',', ':'), ensure_ascii=False)
    print(dst, '| duplicate usage records dropped:', dup, '| answers capped:', capped)

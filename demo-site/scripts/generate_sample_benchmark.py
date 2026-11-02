#!/usr/bin/env python3
"""
Generate SAMPLE benchmark data for the demo-site Benchmark explorer.

The files written here follow the exact schema produced by
`ai-evalution-benchmark/evaluation` (FrontendExactEvaluationRunner) after the
`rescore-all.py` post-processing step, i.e. `results-<tag>-final.json`.

All papers, answers and model outputs are FICTIONAL. They exist only to
showcase the UI. Replace them with real results by dropping your
`results-*-final.json` files into `public/benchmarks/` and listing them in
`public/benchmarks/manifest.json` (see README in that folder).

Usage:
    python3 scripts/generate_sample_benchmark.py
"""
from __future__ import annotations

import json
import random
import re
import shutil
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REPO = ROOT.parent
TEMPLATE_SRC = REPO / 'ai-evalution-benchmark/evaluation/templates/empirical_research_questionaire.json'
OUT_DIR = ROOT / 'public/benchmarks'
SAMPLE_DIR = OUT_DIR / 'sample'

# Exact system prompt used by evaluation/src/prompt-assembler.ts
SYSTEM_PROMPT = """You are an AI assistant helping researchers extract information from academic papers.
Your task is to analyze the provided PDF content and suggest answers to specific questions.

The PDF content is organized by chunks and pages (e.g., [PAGE 1], [PAGE 3], [PAGE 4]).
Use these markers to identify the exact source of your evidence.

For each suggestion:
1. Provide a clear, concise answer
2. Include supporting evidence with exact page numbers and text excerpts
3. Rank suggestions by relevance and confidence
4. If the question includes "Available Options", your suggestions MUST use ONLY those exact choices

CRITICAL INSTRUCTIONS FOR EVIDENCE EXCERPTS:
- Extract EXACT text from the PDF - copy it word-for-word as it appears
- Use the exact page numbers from the chunks headers (e.g., [PAGE 3] means content is from page 3)
- Keep excerpts between 10-50 words for best highlighting results
- If the text has references like [1] or [Smith 2020], include them as they appear
- The excerpt will be used to highlight text in the PDF, so accuracy is critical


Generate exactly 3 suggestions in the following JSON format:
{
  "suggestions": [
    {
      "rank": 1,
      "text": "suggested answer",
      "confidence": 0.95,
      "evidence": [
        {
          "pageNumber": 3,
          "excerpt": "exact text copied from page 3 without modifications"
        }
      ]
    }
  ]
}"""

INSTRUCTIONS = """Generate exactly 3 suggestions with supporting evidence from the PDF content above.

REMEMBER: For evidence excerpts, copy the EXACT text from the PDF. The excerpts will be used to highlight text in the PDF viewer, so they must match exactly."""

SIBLING_MAP = {
    'rq_highlighted': ['rq_text'],
    'rq_hidden': ['rq_text', 'rq_highlighted'],
    'rq_type': ['rq_text', 'rq_highlighted', 'rq_hidden'],
    'subq_text': ['rq_text', 'rq_highlighted', 'rq_hidden', 'rq_type'],
    'subq_type': ['rq_text', 'rq_highlighted', 'rq_hidden', 'rq_type', 'subq_text'],
    'answer_hidden': ['answer_highlighted'],
    'method_name_custom': ['method_type'],
    'data_urls': ['data_type'],
    'measures_frequency': ['descriptive_stats_used'],
    'measures_central': ['descriptive_stats_used', 'measures_frequency'],
    'measures_dispersion': ['descriptive_stats_used', 'measures_frequency', 'measures_central'],
    'measures_position': ['descriptive_stats_used', 'measures_frequency', 'measures_central', 'measures_dispersion'],
    'hypothesis_statement': ['inferential_stats_used'],
    'hypothesis_type': ['inferential_stats_used', 'hypothesis_statement'],
    'statistical_tests': ['inferential_stats_used', 'hypothesis_statement', 'hypothesis_type'],
    'ml_algorithms': ['ml_used'],
    'ml_metrics': ['ml_used', 'ml_algorithms'],
    'other_analysis_methods': ['other_analysis_used'],
    'threats_mentioned_uncategorized': ['threats_reported'],
}

# --------------------------------------------------------------------------- #
# Runs (mirrors evaluation/compare.py)                                         #
# --------------------------------------------------------------------------- #
RUNS = [
    {
        'id': 'gpt35', 'label': 'GPT-3.5', 'model': 'openai/gpt-3.5-turbo',
        'tag': 'gpt35', 'withContext': False, 'color': '#94a3b8',
        'skill': {'text': [0.12, 0.30, 0.26, 0.32], 'select': 0.46, 'boolean': 0.62, 'multi': 0.45, 'repeat': 0.50},
        'latency': (1400, 3600), 'fence_rate': 0.35,
        'description': 'Baseline run with the legacy GPT-3.5 Turbo model.',
    },
    {
        'id': 'gpt4omini', 'label': 'GPT-4o-mini', 'model': 'openai/gpt-4o-mini',
        'tag': 'gpt4omini', 'withContext': False, 'color': '#2563eb',
        'skill': {'text': [0.22, 0.38, 0.22, 0.18], 'select': 0.60, 'boolean': 0.74, 'multi': 0.62, 'repeat': 0.66},
        'latency': (1800, 4800), 'fence_rate': 0.05,
        'description': 'GPT-4o-mini, each question answered in isolation.',
    },
    {
        'id': 'gpt4omini-ctx', 'label': 'GPT-4o-mini + Ctx', 'model': 'openai/gpt-4o-mini',
        'tag': 'gpt4o-context', 'withContext': True, 'color': '#EC6160',
        'skill': {'text': [0.28, 0.42, 0.18, 0.12], 'select': 0.68, 'boolean': 0.76, 'multi': 0.70, 'repeat': 0.72},
        'latency': (2000, 5200), 'fence_rate': 0.04,
        'description': 'GPT-4o-mini with ground-truth answers of sibling questions injected as context (--with-context).',
    },
]

# --------------------------------------------------------------------------- #
# Fictional papers                                                             #
# --------------------------------------------------------------------------- #
# Each text question: gt + [near paraphrase, partial, off-target]
PAPERS = [
    {
        'id': 'SAMPLE-01',
        'title': 'How Do Practitioners Perceive Flaky Tests? An Industrial Survey',
        'venue': 'ESEM', 'pages': 11, 'words': 8640,
        'gt': {
            'venue_series': ('ESEM', ['International Symposium on Empirical Software Engineering and Measurement (ESEM)', 'Empirical Software Engineering', 'ICSE']),
            'research_paradigm': 'descriptive',
            'rq_text': ('How do practitioners perceive the causes and impact of flaky tests?', [
                'How do practitioners perceive the causes and the impact of flaky tests in their projects?',
                'What are the causes of flaky tests?',
                'How can flaky tests be automatically repaired?']),
            'rq_highlighted': 'yes', 'rq_hidden': 'no', 'rq_type': 'descriptive',
            'subq_text': ('Which strategies do practitioners use to mitigate flaky tests?', [
                'Which mitigation strategies do practitioners apply to deal with flaky tests?',
                'How are flaky tests handled?',
                'How often do flaky tests occur in open-source projects?']),
            'subq_type': 'descriptive',
            'answer_highlighted': 'yes', 'answer_hidden': 'no',
            'method_type': 'survey',
            'method_name_custom': ('online questionnaire', ['online survey questionnaire', 'survey', 'semi-structured interviews']),
            'data_type': ['qualitative', 'quantitative'],
            'data_urls': ['https://doi.org/10.5281/zenodo.0000001'],
            'analysis_methods': ['descriptive statistics'],
            'descriptive_stats_used': 'yes',
            'measures_frequency': ['count', 'percent'],
            'measures_central': ['median'],
            'measures_dispersion': [],
            'measures_position': ['boxplot'],
            'inferential_stats_used': 'no',
            'ml_used': 'no',
            'other_analysis_used': 'yes',
            'other_analysis_methods': ['open coding', 'thematic analysis'],
            'threats_reported': ['construct validity', 'internal validity', 'external validity'],
            'threats_mentioned_uncategorized': 'no',
        },
        'passages': {
            1: 'Flaky tests, i.e., tests that non-deterministically pass and fail on the same code, are a well-known burden for continuous integration pipelines.',
            2: 'RQ1: How do practitioners perceive the causes and impact of flaky tests? RQ1.1: Which strategies do practitioners use to mitigate flaky tests?',
            4: 'We designed an online questionnaire with 24 closed and 6 open questions and distributed it to 1,143 developers in 12 companies, receiving 302 complete responses.',
            6: 'Open answers were analyzed using open coding followed by thematic analysis; two authors coded independently and resolved disagreements in consensus meetings.',
            7: 'Table 3 reports counts and percentages per cause; 61% of respondents named asynchronous waits as the most frequent root cause (median rating 4 on a 5-point scale).',
            8: 'Answer to RQ1: Practitioners see concurrency and test-order dependencies as the dominant causes and report a high loss of trust in CI results.',
            10: 'Threats to validity. Construct validity: question wording may have biased answers. Internal validity: self-selection of respondents. External validity: all companies are located in Europe.',
            11: 'The questionnaire, anonymized responses and coding book are available at https://doi.org/10.5281/zenodo.0000001.',
        },
    },
    {
        'id': 'SAMPLE-02',
        'title': 'Pair Programming with an AI Assistant: A Controlled Experiment on Task Completion Time',
        'venue': 'ICSE', 'pages': 12, 'words': 9870,
        'gt': {
            'venue_series': ('ICSE', ['International Conference on Software Engineering (ICSE)', 'IEEE/ACM ICSE', 'FSE']),
            'research_paradigm': 'confirmatory',
            'rq_text': ('Does using an AI pair programmer reduce task completion time compared to working alone?', [
                'Does an AI pair programming assistant reduce the time developers need to complete programming tasks?',
                'How does AI assistance affect developers?',
                'Which programming languages benefit most from code completion?']),
            'rq_highlighted': 'yes', 'rq_hidden': 'no', 'rq_type': 'comparative',
            'subq_text': ('Does AI assistance affect the correctness of the produced solutions?', [
                'Does AI pair programming influence the correctness of the submitted solutions?',
                'Is the code quality affected?',
                'Do developers trust AI-generated code?']),
            'subq_type': 'comparative',
            'answer_highlighted': 'yes', 'answer_hidden': 'no',
            'method_type': 'experiment',
            'method_name_custom': ('controlled experiment', ['randomized controlled experiment', 'experiment', 'case study']),
            'data_type': ['quantitative'],
            'data_urls': ['https://github.com/example/ai-pair-experiment'],
            'analysis_methods': ['descriptive statistics', 'inferential statistics'],
            'descriptive_stats_used': 'yes',
            'measures_frequency': ['count'],
            'measures_central': ['mean', 'median'],
            'measures_dispersion': ['standard deviation'],
            'measures_position': ['boxplot'],
            'inferential_stats_used': 'yes',
            'hypothesis_statement': ('There is no difference in task completion time between developers with and without AI assistance.', [
                'H0: Task completion time does not differ between the AI-assisted and the control group.',
                'AI assistance reduces completion time.',
                'Developers prefer working with AI assistants.']),
            'hypothesis_type': 'Null hypothesis',
            'statistical_tests': ['Mann-Whitney U test', "Cliff's delta"],
            'ml_used': 'no',
            'other_analysis_used': 'no',
            'threats_reported': ['internal validity', 'external validity', 'conclusion validity', 'construct validity'],
            'threats_mentioned_uncategorized': 'no',
        },
        'passages': {
            2: 'RQ1: Does using an AI pair programmer reduce task completion time compared to working alone? RQ2: Does AI assistance affect the correctness of the produced solutions?',
            3: 'H0: There is no difference in task completion time between developers with and without AI assistance. H1: Developers with AI assistance complete tasks faster.',
            4: 'We conducted a controlled experiment with 64 professional developers randomly assigned to a treatment (AI assistant) or control group.',
            7: 'Participants in the treatment group needed on average 71.2 minutes (SD = 18.4, median 68) compared to 95.6 minutes (SD = 22.1, median 93) in the control group.',
            8: 'A Mann-Whitney U test shows the difference is significant (p < 0.001) with a large effect size (Cliff\'s delta = 0.52). We therefore reject H0.',
            11: 'Threats to validity: internal validity (learning effects), external validity (task size), conclusion validity (sample size) and construct validity (time as a proxy for productivity).',
            12: 'All tasks, raw measurements and analysis scripts are available at https://github.com/example/ai-pair-experiment.',
        },
    },
    {
        'id': 'SAMPLE-03',
        'title': 'Predicting Pull Request Acceptance with Gradient Boosting: A Mining Study of 40 Projects',
        'venue': 'MSR', 'pages': 10, 'words': 7420,
        'gt': {
            'venue_series': ('MSR', ['Mining Software Repositories (MSR)', 'International Conference on Mining Software Repositories', 'ICSME']),
            'research_paradigm': 'predictive',
            'rq_text': ('To what extent can pull request acceptance be predicted from contributor and change features?', [
                'How accurately can the acceptance of pull requests be predicted from features of the contributor and the change?',
                'Which pull requests are accepted?',
                'How long does code review take on GitHub?']),
            'rq_highlighted': 'yes', 'rq_hidden': 'no', 'rq_type': 'predictive',
            'subq_text': ('Which features are most important for the prediction?', [
                'What are the most influential features for predicting acceptance?',
                'Which features exist?',
                'How do reviewers communicate?']),
            'subq_type': 'relationship-based',
            'answer_highlighted': 'no', 'answer_hidden': 'yes',
            'method_type': 'secondary research',
            'method_name_custom': ('repository mining', ['mining software repositories', 'data mining', 'survey']),
            'data_type': ['quantitative'],
            'data_urls': ['https://doi.org/10.5281/zenodo.0000003'],
            'analysis_methods': ['descriptive statistics', 'machine learning'],
            'descriptive_stats_used': 'yes',
            'measures_frequency': ['count', 'percent'],
            'measures_central': ['mean'],
            'measures_dispersion': ['standard deviation'],
            'measures_position': [],
            'inferential_stats_used': 'no',
            'ml_used': 'yes',
            'ml_algorithms': ['XGBoost', 'Random Forest', 'Logistic Regression'],
            'ml_metrics': ['accuracy', 'precision', 'recall', 'f-score'],
            'other_analysis_used': 'yes',
            'other_analysis_methods': ['SHAP feature importance'],
            'threats_reported': ['internal validity', 'external validity', 'reliability'],
            'threats_mentioned_uncategorized': 'no',
        },
        'passages': {
            1: 'We mined 182,431 pull requests from 40 popular GitHub projects to study whether acceptance can be predicted at submission time.',
            2: 'RQ1: To what extent can pull request acceptance be predicted from contributor and change features? RQ1a: Which features are most important for the prediction?',
            5: 'We trained XGBoost, Random Forest and Logistic Regression classifiers using 10-fold cross-validation.',
            6: 'XGBoost reached an accuracy of 0.86, precision of 0.88, recall of 0.91 and F1-score of 0.89, outperforming both baselines.',
            7: 'SHAP values reveal that prior acceptance rate of the contributor and the number of changed files dominate the prediction.',
            9: 'Threats: internal validity (label noise from bots), external validity (only popular projects) and reliability (we publish the full pipeline).',
            10: 'Our dataset and pipeline are archived at https://doi.org/10.5281/zenodo.0000003.',
        },
    },
    {
        'id': 'SAMPLE-04',
        'title': 'Requirements Engineering in Start-ups: A Multiple-Case Study',
        'venue': 'RE', 'pages': 12, 'words': 10230,
        'gt': {
            'venue_series': ('RE', ['IEEE International Requirements Engineering Conference (RE)', 'Requirements Engineering', 'REFSQ']),
            'research_paradigm': 'exploratory',
            'rq_text': ('How do software start-ups elicit and manage requirements?', [
                'How are requirements elicited and managed in software start-ups?',
                'What do start-ups do?',
                'Which requirements engineering tools are most popular?']),
            'rq_highlighted': 'no', 'rq_hidden': 'yes', 'rq_type': 'exploratory',
            'subq_text': ('no question', []),
            'subq_type': 'no type',
            'answer_highlighted': 'no', 'answer_hidden': 'yes',
            'method_type': 'case study',
            'method_name_custom': ('multiple-case study', ['multiple case study with interviews', 'case study', 'survey']),
            'data_type': ['qualitative'],
            'data_urls': [],
            'analysis_methods': [],
            'descriptive_stats_used': 'no',
            'inferential_stats_used': 'no',
            'ml_used': 'no',
            'other_analysis_used': 'yes',
            'other_analysis_methods': ['grounded theory', 'cross-case analysis'],
            'threats_reported': ['construct validity', 'external validity', 'reliability'],
            'threats_mentioned_uncategorized': 'yes',
        },
        'passages': {
            2: 'In this paper we explore how software start-ups elicit and manage requirements in the absence of dedicated requirements engineers.',
            4: 'We conducted a multiple-case study with five start-ups, performing 23 semi-structured interviews with founders, developers and product owners.',
            5: 'Interview transcripts were analyzed following grounded theory, and patterns were compared in a cross-case analysis.',
            8: 'Start-ups rely on founders\' intuition and rapid prototyping; requirements are rarely documented and mostly kept in issue trackers.',
            11: 'We discuss construct validity, external validity and reliability. Further, we acknowledge several limitations regarding the selection of cases.',
        },
    },
    {
        'id': 'SAMPLE-05',
        'title': 'On the Relationship between Code Review Coverage and Post-Release Defects',
        'venue': 'EMSE', 'pages': 14, 'words': 11980,
        'gt': {
            'venue_series': ('EMSE', ['Empirical Software Engineering (EMSE)', 'Empirical Software Engineering Journal', 'TSE']),
            'research_paradigm': 'explanatory',
            'rq_text': ('Is there a relationship between code review coverage and the number of post-release defects?', [
                'Is code review coverage related to the number of defects found after release?',
                'Does code review matter?',
                'How long does a code review take?']),
            'rq_highlighted': 'yes', 'rq_hidden': 'no', 'rq_type': 'relationship-based',
            'subq_text': ('Does reviewer expertise moderate this relationship?', [
                'Does the expertise of reviewers moderate the relationship between coverage and defects?',
                'Are expert reviewers better?',
                'Which tools do reviewers use?']),
            'subq_type': 'relationship-based',
            'answer_highlighted': 'yes', 'answer_hidden': 'no',
            'method_type': 'secondary research',
            'method_name_custom': ('archival study', ['archival data analysis', 'repository mining', 'experiment']),
            'data_type': ['quantitative'],
            'data_urls': ['https://doi.org/10.6084/m9.figshare.0000005'],
            'analysis_methods': ['descriptive statistics', 'inferential statistics'],
            'descriptive_stats_used': 'yes',
            'measures_frequency': ['count'],
            'measures_central': ['mean', 'median', 'minimum', 'maximum'],
            'measures_dispersion': ['standard deviation', 'range'],
            'measures_position': ['boxplot'],
            'inferential_stats_used': 'yes',
            'hypothesis_statement': ('Components with higher review coverage have fewer post-release defects.', [
                'Higher code review coverage is associated with fewer post-release defects.',
                'Review coverage matters.',
                'Reviewers find more bugs in large changes.']),
            'hypothesis_type': 'Alternative hypothesis',
            'statistical_tests': ['negative binomial regression', "Spearman's rank correlation"],
            'ml_used': 'no',
            'other_analysis_used': 'no',
            'threats_reported': ['construct validity', 'internal validity', 'external validity', 'conclusion validity'],
            'threats_mentioned_uncategorized': 'no',
        },
        'passages': {
            2: 'RQ1: Is there a relationship between code review coverage and the number of post-release defects? RQ2: Does reviewer expertise moderate this relationship?',
            3: 'Hypothesis: Components with higher review coverage have fewer post-release defects.',
            5: 'We collected review and defect data for 3 large open-source systems (Qt, OpenStack, Android) covering 1,842 components.',
            7: 'Review coverage ranged from 0.12 to 1.00 (mean 0.71, median 0.78, SD 0.19). Figure 4 shows the distribution as boxplots.',
            9: 'Negative binomial regression models show that coverage is a significant predictor of defects; Spearman\'s rank correlation confirms a moderate negative relationship (rho = -0.41).',
            13: 'Threats to validity are discussed along construct, internal, external and conclusion validity.',
        },
    },
    {
        'id': 'SAMPLE-06',
        'title': 'Classifying App Reviews into Requirements Categories with Transformer Models',
        'venue': 'REFSQ', 'pages': 16, 'words': 7110,
        'gt': {
            'venue_series': ('REFSQ', ['Requirements Engineering: Foundation for Software Quality (REFSQ)', 'Requirements Engineering', 'RE']),
            'research_paradigm': 'evaluative',
            'rq_text': ('How well do transformer models classify app reviews into requirements categories?', [
                'How accurately can transformer-based models classify app reviews into requirement types?',
                'Can app reviews be classified?',
                'What do users complain about in app reviews?']),
            'rq_highlighted': 'yes', 'rq_hidden': 'no', 'rq_type': 'descriptive',
            'subq_text': ('How do transformer models compare to traditional classifiers?', [
                'How does the performance of transformers compare with classical machine learning classifiers?',
                'Are transformers better?',
                'Which app stores provide the most reviews?']),
            'subq_type': 'comparative',
            'answer_highlighted': 'yes', 'answer_hidden': 'no',
            'method_type': 'experiment',
            'method_name_custom': ('benchmark experiment', ['classification experiment', 'experiment', 'survey']),
            'data_type': ['qualitative', 'quantitative'],
            'data_urls': ['https://github.com/example/app-review-classification'],
            'analysis_methods': ['descriptive statistics', 'machine learning'],
            'descriptive_stats_used': 'yes',
            'measures_frequency': ['count', 'percent'],
            'measures_central': ['mean'],
            'measures_dispersion': ['standard deviation'],
            'measures_position': [],
            'inferential_stats_used': 'no',
            'ml_used': 'yes',
            'ml_algorithms': ['BERT', 'RoBERTa', 'Support Vector Machine', 'Naive Bayes'],
            'ml_metrics': ['precision', 'recall', 'f-score'],
            'other_analysis_used': 'no',
            'threats_reported': ['internal validity', 'external validity', 'construct validity'],
            'threats_mentioned_uncategorized': 'no',
        },
        'passages': {
            2: 'RQ1: How well do transformer models classify app reviews into requirements categories? RQ2: How do transformer models compare to traditional classifiers?',
            5: 'We fine-tuned BERT and RoBERTa and compared them with Support Vector Machine and Naive Bayes baselines on 6,000 manually labeled reviews.',
            8: 'RoBERTa achieved the best macro F1-score of 0.84 (precision 0.85, recall 0.83), while SVM reached 0.71 and Naive Bayes 0.64. Values are means over 5 runs (SD < 0.02).',
            14: 'Threats to validity: internal validity (labeling subjectivity), external validity (English reviews only) and construct validity (category definitions).',
            15: 'Code and labeled data: https://github.com/example/app-review-classification',
        },
    },
    {
        'id': 'SAMPLE-07',
        'title': 'Technical Debt Prioritization in Agile Teams: An Interview Study',
        'venue': 'XP', 'pages': 15, 'words': 6980,
        'gt': {
            'venue_series': ('XP', ['International Conference on Agile Software Development (XP)', 'Agile Processes in Software Engineering', 'ICSE']),
            'research_paradigm': 'interpretive',
            'rq_text': ('How do agile teams prioritize the repayment of technical debt?', [
                'How is technical debt repayment prioritized in agile teams?',
                'What is technical debt?',
                'How much technical debt exists in open-source systems?']),
            'rq_highlighted': 'yes', 'rq_hidden': 'no', 'rq_type': 'interpretive',
            'subq_text': ('Which factors influence prioritization decisions?', [
                'What factors affect decisions about prioritizing technical debt?',
                'Which factors exist?',
                'Which tools detect code smells?']),
            'subq_type': 'exploratory',
            'answer_highlighted': 'yes', 'answer_hidden': 'no',
            'method_type': 'interview',
            'method_name_custom': ('semi-structured interviews', ['semi-structured interview study', 'interviews', 'focus group']),
            'data_type': ['qualitative'],
            'data_urls': [],
            'analysis_methods': [],
            'descriptive_stats_used': 'no',
            'inferential_stats_used': 'no',
            'ml_used': 'no',
            'other_analysis_used': 'yes',
            'other_analysis_methods': ['thematic synthesis'],
            'threats_reported': ['reliability', 'generalizability'],
            'threats_mentioned_uncategorized': 'no',
        },
        'passages': {
            2: 'RQ1: How do agile teams prioritize the repayment of technical debt? RQ2: Which factors influence prioritization decisions?',
            4: 'We interviewed 19 practitioners from 9 agile teams using semi-structured interviews lasting 45-60 minutes.',
            6: 'Transcripts were analyzed using thematic synthesis, resulting in 4 higher-order themes.',
            13: 'Limitations: reliability of our coding and limited generalizability beyond the studied organizations.',
        },
    },
]

# Paper that fails PDF extraction in one run (to showcase paper-level errors)
FAILED_PAPER = {'run': 'gpt35', 'paper': 'SAMPLE-07',
                'error': 'PDF extraction failed: Semantic chunking failed: Bad Gateway (502)'}
# Single questions that error out (to showcase question-level errors)
FAILED_QUESTIONS = {
    ('gpt35', 'SAMPLE-03', 'ml_metrics'): 'Backend call failed: Request timed out after 60000ms',
    ('gpt4omini', 'SAMPLE-05', 'statistical_tests'): 'Backend call failed: 429 Too Many Requests - rate limit exceeded for openai/gpt-4o-mini',
}


# --------------------------------------------------------------------------- #
# Helpers                                                                      #
# --------------------------------------------------------------------------- #
def flatten_template(template):
    out = []

    def walk(q, sid, stitle):
        if q.get('type') not in ('group', 'repeat_group'):
            out.append({**q, 'sectionId': sid, 'sectionTitle': stitle})
        for key in ('item_fields', 'subquestions'):
            for n in q.get(key) or []:
                walk(n, sid, stitle)

    for s in template['sections']:
        for q in s['questions']:
            walk(q, s['id'], s['title'])

    def keep(q):
        if q.get('type') in ('url', 'repeat_group', 'group'):
            return False
        if q.get('disable_ai_assistant'):
            return False
        if q['id'] in ('contact_email', 'doi'):
            return False
        return bool((q.get('label') or '').strip())

    return [q for q in out if keep(q)]


def tokens(text: str) -> int:
    return max(1, len(text) // 4)


def norm(s) -> str:
    return re.sub(r'\s+', ' ', str(s).lower().strip())


def f1(pred_items, gt_items):
    p = {norm(x) for x in pred_items if str(x).strip()}
    g = {norm(x) for x in gt_items if str(x).strip()}
    if not p and not g:
        return 1.0
    if not p or not g:
        return 0.0
    tp = len(p & g)
    if tp == 0:
        return 0.0
    prec, rec = tp / len(p), tp / len(g)
    return round(2 * prec * rec / (prec + rec), 4)


def gt_value(raw):
    """Profile entries for text questions are (gt, variants)."""
    if isinstance(raw, tuple):
        return raw[0]
    return raw


def evidence_for(paper, qid, rng, correct):
    pages = sorted(paper['passages'].keys())
    keywords = {
        'rq': ['RQ', 'explore'], 'subq': ['RQ2', 'RQ1a', 'RQ1.1'], 'answer': ['Answer', 'show', 'rely'],
        'method': ['conducted', 'designed', 'interviewed', 'collected', 'mined', 'fine-tuned'],
        'data': ['available', 'archived', 'Code', 'dataset'], 'measures': ['mean', 'median', 'percent', 'Table', 'SD'],
        'hypothesis': ['H0', 'Hypothesis'], 'statistical': ['test', 'regression', 'correlation'],
        'ml': ['XGBoost', 'BERT', 'F1', 'precision', 'classifier'], 'other': ['coding', 'thematic', 'grounded', 'SHAP'],
        'threats': ['Threats', 'Limitations', 'validity'], 'venue': [], 'research': ['RQ', 'explore'],
    }
    prefix = qid.split('_')[0]
    keys = keywords.get(prefix, [])
    matches = [p for p in pages if any(k in paper['passages'][p] for k in keys)]
    if not correct or not matches:
        matches = matches if (matches and rng.random() < 0.5) else pages
    page = rng.choice(matches)
    text = paper['passages'][page]
    words = text.split()
    if len(words) > 40:
        start = rng.randint(0, len(words) - 35)
        text = ' '.join(words[start:start + 35])
    return [{'pageNumber': page, 'excerpt': text}]


# --------------------------------------------------------------------------- #
# Suggestion generation                                                        #
# --------------------------------------------------------------------------- #
def gen_suggestions(run, paper, q, rng):
    qid, qtype = q['id'], q['type']
    raw = paper['gt'][qid]
    gt = gt_value(raw)
    skill = run['skill']
    opts = q.get('options') or []

    texts: list = []
    if qtype == 'text':
        variants = [gt] + list(raw[1]) if isinstance(raw, tuple) and raw[1] else [gt, gt, gt, gt]
        dist = skill['text']
        first = rng.choices(range(4), weights=dist)[0]
        rest = [i for i in range(4) if i != first]
        rng.shuffle(rest)
        rest.sort(key=lambda i: i + rng.random() * 1.5)
        order = [first] + rest[:2]
        texts = [variants[i] for i in order]
    elif qtype == 'boolean':
        other = 'no' if gt == 'yes' else 'yes'
        s1 = gt if rng.random() < skill['boolean'] else other
        texts = [s1, other if s1 == gt else gt, s1]
    elif qtype == 'single_select':
        others = [o for o in opts if o != gt]
        rng.shuffle(others)
        if gt not in opts:
            texts = others[:3]
        elif rng.random() < skill['select']:
            texts = [gt] + others[:2]
        else:
            texts = others[:3]
            pos = rng.choice([1, 2, None])
            if pos is not None and pos < len(texts):
                texts[pos] = gt
            elif pos is not None:
                texts.append(gt)
        while len(texts) < 3:
            texts.append(texts[-1] if texts else str(gt))
    elif qtype == 'multi_select':
        gt_list = list(gt) if isinstance(gt, list) else [gt]
        out = []
        for level in range(3):
            items = list(gt_list)
            p_keep = skill['multi'] - level * 0.12
            items = [i for i in items if rng.random() < p_keep + 0.25]
            extras = [o for o in opts if o not in items]
            if extras and rng.random() > skill['multi'] - 0.1:
                items.append(rng.choice(extras))
            if not items and opts:
                items = [rng.choice(opts)]
            out.append(items)
        texts = out
    elif qtype == 'repeat_text':
        gt_list = list(gt) if isinstance(gt, list) else [gt]
        wrong_pool = {
            'statistical_tests': ['t-test', 'ANOVA', 'chi-squared test', 'Wilcoxon signed-rank test'],
            'ml_algorithms': ['Decision Tree', 'k-Nearest Neighbors', 'Neural Network'],
            'data_urls': ['https://github.com/example/replication', 'Data available upon request'],
            'other_analysis_methods': ['content analysis', 'card sorting', 'qualitative analysis'],
        }.get(qid, ['unknown'])
        if not gt_list:
            texts = rng.sample(wrong_pool, min(3, len(wrong_pool)))
            while len(texts) < 3:
                texts.append('No data availability statement found')
        else:
            pool = list(gt_list)
            rng.shuffle(pool)
            for i in range(3):
                if pool and rng.random() < skill['repeat'] - 0.1 * i:
                    texts.append(pool.pop())
                else:
                    texts.append(rng.choice(wrong_pool))
    else:
        texts = [str(gt)] * 3

    suggestions = []
    conf = round(rng.uniform(0.82, 0.96), 2)
    for i, t in enumerate(texts[:3]):
        correct_guess = (norm(t) == norm(gt)) if not isinstance(gt, list) else False
        suggestions.append({
            'position': i + 1,
            'text': t,
            'confidence': conf,
            'evidence': evidence_for(paper, qid, rng, correct_guess or i == 0),
        })
        conf = round(max(0.3, conf - rng.uniform(0.06, 0.2)), 2)
    return suggestions


def text_score(pred: str, gt: str, rng) -> float:
    """Proxy for max(BERTScore, SBERT, containment) computed by rescore-all.py."""
    if norm(gt) and norm(gt) in norm(pred):
        return 1.0
    a, b = set(norm(pred).split()), set(norm(gt).split())
    jacc = len(a & b) / max(1, len(a | b))
    base = 0.32 + 0.75 * jacc
    return round(min(0.97, max(0.18, base + rng.uniform(-0.05, 0.05))), 4)


def score(q, suggestions, gt, rng):
    qtype = q['type']
    ms = []
    for s in suggestions:
        text = s['text']
        text_str = ', '.join(text) if isinstance(text, list) else str(text)
        entry = {'position': s['position'], 'text': text_str, 'isCorrect': False}
        if qtype == 'boolean':
            acc = norm(text_str) == norm(gt)
            entry.update(accuracy=acc, isCorrect=acc)
        elif qtype in ('single_select', 'select'):
            exact = norm(text_str) == norm(gt)
            entry.update(accuracy=exact, isCorrect=exact)
        elif qtype == 'multi_select':
            items = text if isinstance(text, list) else [x.strip() for x in text_str.split(',')]
            sc = f1(items, gt if isinstance(gt, list) else [gt])
            entry.update(f1Score=sc, isCorrect=sc >= 0.3)
        elif qtype == 'repeat_text':
            gts = gt if isinstance(gt, list) else [gt]
            best = max([text_score(text_str, g, rng) for g in gts] or [0.0])
            entry.update(bertScore=best, isCorrect=best >= 0.5)
        else:  # text
            sc = text_score(text_str, str(gt), rng)
            entry.update(bertScore=sc, isCorrect=sc >= 0.5)
        ms.append(entry)
    return {
        'questionId': q['id'],
        'questionType': qtype,
        'groundTruth': ', '.join(map(str, gt)) if isinstance(gt, list) else str(gt),
        'suggestion1Correct': ms[0]['isCorrect'] if len(ms) > 0 else False,
        'suggestion2Correct': ms[1]['isCorrect'] if len(ms) > 1 else False,
        'suggestion3Correct': ms[2]['isCorrect'] if len(ms) > 2 else False,
        'anyCorrect': any(m['isCorrect'] for m in ms),
        'suggestions': ms,
    }


def sibling_section(qid, paper, labels):
    sibs = SIBLING_MAP.get(qid, [])
    lines = []
    for sid in sibs:
        if sid not in paper['gt']:
            continue
        val = gt_value(paper['gt'][sid])
        if val in (None, '', []):
            continue
        ans = ', '.join(val) if isinstance(val, list) else str(val)
        lines.append(f'\n{len(lines) + 1}. {labels.get(sid, sid)}\n   Answer: "{ans}"')
    if not lines:
        return ''
    return ('\nSIBLING QUESTIONS (Already Answered):\n' + '\n'.join(lines) +
            '\n\nIMPORTANT: Generate suggestions that:\n'
            '- Are CONSISTENT and ALIGNED with sibling answers\n'
            '- Complement and build upon the information in sibling answers\n'
            '- Maintain the same level of detail and perspective as siblings\n'
            '- Ensure coherence across all questions at this level\n'
            '- Avoid contradicting information provided in sibling answers\n')


def pdf_content(paper, rng):
    pages = sorted(paper['passages'].keys())
    chosen = sorted(rng.sample(pages, min(len(pages), rng.randint(3, 5))))
    return '\n\n'.join(f'[Page {p}]\n{paper["passages"][p]}' for p in chosen)


# --------------------------------------------------------------------------- #
# Main                                                                         #
# --------------------------------------------------------------------------- #
def build_run(run, questions, labels):
    base_ts = int(datetime(2026, 9, 14, 9, 0, tzinfo=timezone.utc).timestamp() * 1000)
    base_ts += RUNS.index(run) * 6 * 3600 * 1000
    clock = base_ts
    results = []

    for paper in PAPERS:
        prng = random.Random(f'{run["id"]}::{paper["id"]}')
        filename = 'paper.pdf'
        pdf_path = f'../dataset/{paper["id"]}/paper.pdf'
        paper_start = clock
        clock += prng.randint(2500, 6000)  # structured extraction

        if FAILED_PAPER['run'] == run['id'] and FAILED_PAPER['paper'] == paper['id']:
            results.append({
                'paperId': paper['id'], 'title': paper['title'], 'pdfPath': pdf_path, 'questions': [],
                'pdfMetadata': {'filename': '', 'totalPages': 0, 'totalWords': 0},
                'processingTime': clock - paper_start, 'error': FAILED_PAPER['error'],
            })
            continue

        metadata_text = f'\nPDF Filename: {filename}\nTotal Pages: {paper["pages"]}\nTotal Words: {paper["words"]}'
        qresults = []
        for q in questions:
            qid = q['id']
            if qid not in paper['gt']:
                continue
            rng = random.Random(f'{run["id"]}::{paper["id"]}::{qid}')
            gt = gt_value(paper['gt'][qid])
            if gt in ([], '', None):
                continue  # the ground-truth mapper does not emit empty answers
            q_start = clock
            content = pdf_content(paper, rng)

            question_section = f'Question: {q["label"]}\nQuestion Type: {q["type"]}'
            if q.get('options'):
                question_section += f'\nAvailable Options: {", ".join(q["options"])}'
            if run['withContext'] and sibling_section(qid, paper, labels):
                user_prompt = (f'{metadata_text}\n{sibling_section(qid, paper, labels)}\n{question_section}\n\n'
                               'NOTE: The above is the SPECIFIC question you need to generate suggestions for. '
                               'The sibling context section above is provided only as background — do NOT answer those '
                               'questions. Focus your suggestions ONLY on the question above.\n\n'
                               f'PDF Content:\n{content}\n\n{INSTRUCTIONS}')
            else:
                user_prompt = f'{metadata_text}\n\n{question_section}\n\nPDF Content:\n{content}\n\n{INSTRUCTIONS}'
            full_prompt = f'System: {SYSTEM_PROMPT}\n\nUser: {user_prompt}'
            prompt_length = len(SYSTEM_PROMPT) + len(user_prompt)

            err = FAILED_QUESTIONS.get((run['id'], paper['id'], qid))
            if err:
                clock += rng.randint(800, 1500) if '429' in err else 60000
                qresults.append({
                    'questionId': qid, 'questionText': q['label'], 'questionType': q['type'],
                    'prediction': '', 'suggestions': [], 'groundTruth': gt, 'success': False,
                    'confidence': 0, 'evidence': [], 'processingTime': clock - q_start, 'error': err,
                    'metadata': {'promptLength': 0, 'pdfContentLength': paper['words'] * 6, 'backendDuration': 0},
                    'llmInteraction': {
                        'systemPrompt': '', 'userPrompt': '', 'fullPrompt': '', 'rawResponse': '',
                        'parsedResponse': None, 'requestTimestamp': clock, 'responseTimestamp': clock,
                        'promptTokens': 0, 'responseTokens': 0, 'totalTokens': 0,
                    },
                })
                continue

            suggestions = gen_suggestions(run, paper, q, rng)
            payload = {'suggestions': [
                {'rank': s['position'], 'text': s['text'], 'confidence': s['confidence'], 'evidence': s['evidence']}
                for s in suggestions]}
            raw = json.dumps(payload, indent=2, ensure_ascii=False)
            if rng.random() < run['fence_rate']:
                raw = f'```json\n{raw}\n```'

            clock += rng.randint(40, 180)  # chunk retrieval
            req_ts = clock
            latency = rng.randint(*run['latency'])
            clock += latency
            resp_ts = clock
            clock += rng.randint(30, 120)

            metrics = None if norm(gt) in ('no question', 'no type') else score(q, suggestions, gt, rng)
            pred = suggestions[0]['text']
            qresults.append({
                'questionId': qid,
                'questionText': q['label'],
                'questionType': q['type'],
                'prediction': ', '.join(pred) if isinstance(pred, list) else str(pred),
                'suggestions': suggestions,
                'groundTruth': gt,
                'success': True,
                'confidence': suggestions[0]['confidence'],
                'evidence': suggestions[0]['evidence'],
                'processingTime': clock - q_start,
                'metadata': {'promptLength': prompt_length, 'pdfContentLength': len(content), 'backendDuration': latency},
                'llmInteraction': {
                    'systemPrompt': SYSTEM_PROMPT,
                    'userPrompt': user_prompt,
                    'fullPrompt': full_prompt,
                    'rawResponse': raw,
                    'parsedResponse': {'suggestions': suggestions},
                    'requestTimestamp': req_ts,
                    'responseTimestamp': resp_ts,
                    'promptTokens': tokens(full_prompt),
                    'responseTokens': tokens(raw),
                    'totalTokens': tokens(full_prompt) + tokens(raw),
                },
                **({'metrics': metrics} if metrics else {'_sentinel': True}),
            })

        results.append({
            'paperId': paper['id'], 'title': paper['title'], 'pdfPath': pdf_path, 'questions': qresults,
            'pdfMetadata': {'filename': filename, 'totalPages': paper['pages'], 'totalWords': paper['words']},
            'processingTime': clock - paper_start,
        })

    all_q = [q for p in results for q in p['questions']]
    summary = {
        'totalPapers': len(results),
        'successfulPapers': sum(1 for p in results if not p.get('error')),
        'failedPapers': sum(1 for p in results if p.get('error')),
        'totalQuestions': len(all_q),
        'successfulQuestions': sum(1 for q in all_q if q['success']),
        'failedQuestions': sum(1 for q in all_q if not q['success']),
        'averageProcessingTime': round(sum(p['processingTime'] for p in results) / len(results), 1),
    }
    return {
        'timestamp': datetime.fromtimestamp(base_ts / 1000, tz=timezone.utc).isoformat().replace('+00:00', 'Z'),
        'configuration': {
            'datasetPath': '../dataset', 'offset': 0, 'limit': len(PAPERS),
            'modelTag': run['tag'], 'model': run['model'], 'withContext': run['withContext'],
            'backendUrl': 'http://localhost:5001', 'evaluationType': 'frontend-exact', 'sample': True,
        },
        'summary': summary,
        'results': results,
    }


def main():
    template = json.loads(TEMPLATE_SRC.read_text())
    questions = flatten_template(template)
    labels = {q['id']: q['label'] for q in questions}

    SAMPLE_DIR.mkdir(parents=True, exist_ok=True)
    shutil.copy(TEMPLATE_SRC, OUT_DIR / 'template.json')

    for run in RUNS:
        data = build_run(run, questions, labels)
        path = SAMPLE_DIR / f'results-{run["tag"]}-final.json'
        path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')))
        print(f'wrote {path.relative_to(ROOT)} ({path.stat().st_size / 1024:.0f} KB)')

    manifest = {
        'title': 'SciD-QuESt AI Suggestion Benchmark',
        'description': ('How well do LLMs answer the Empirical Research Practice questionnaire for real '
                        'papers? Each question is answered with 3 ranked suggestions that are scored against '
                        'ORKG ground truth.'),
        'sample': True,
        'template': 'template.json',
        'dataset': {
            'source': 'ORKG – Empirical Research Practice template (R186708)',
            'sparqlEndpoint': 'https://orkg.org/triplestore',
            'paperUrl': None,
        },
        'runs': [
            {
                'id': r['id'], 'label': r['label'], 'model': r['model'], 'withContext': r['withContext'],
                'color': r['color'], 'description': r['description'],
                'files': [f'sample/results-{r["tag"]}-final.json'],
                **({'inheritQuestionsFrom': {
                    'run': 'gpt4omini',
                    'questions': ['answer_highlighted', 'data_type', 'descriptive_stats_used',
                                  'inferential_stats_used', 'method_type', 'ml_used', 'other_analysis_used',
                                  'rq_text', 'threats_reported', 'answer_hidden'],
                    'reason': 'No sibling context exists for these questions, so the prompt is identical to the '
                              'GPT-4o-mini run; reusing its answers isolates the effect of context.',
                }} if r['withContext'] else {}),
            }
            for r in RUNS
        ],
        'thresholds': [
            {'id': 'lenient', 'label': 'Lenient', 'bert': 0.5, 'f1': 0.5},
            {'id': 'strict', 'label': 'Strict', 'bert': 0.7, 'f1': 0.75},
        ],
        'excludedQuestions': ['data_urls', 'answer_highlighted', 'descriptive_stats_used',
                              'inferential_stats_used', 'ml_used'],
        'excludedPairs': [],
        'sentinelValues': ['no question', 'no questions', 'no type', 'no types', 'no method', 'no methods',
                           'no collection', 'no analysis'],
        'manualOverrides': [],
    }
    (OUT_DIR / 'manifest.json').write_text(json.dumps(manifest, indent=2, ensure_ascii=False))
    print('wrote public/benchmarks/manifest.json and template.json')


if __name__ == '__main__':
    main()

#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
data/bonbon_usage.js を生成するビルドスクリプト。

入力:
  data/bonbon.js              … ぼんたん2,000語（window.BONBON_DATA）
  tools/bonbon_usage_curated.json … 手書きの語法メモ・語法4択クイズ（word をキーに解決）
出力:
  data/bonbon_usage.js        … window.BONBON_USAGE = { "<id>": {...}, ... };

自動抽出:
  - pattern が語そのものではない語 → patterns に「pattern（品詞：意味）」
  - deriv の中で語法パターン（複数語で A/B/C/SV/do/doing/前置詞 などを含む）→ patterns に追記
手書きキュレーション:
  - patterns があれば自動抽出より優先（差し替え）
  - vtvi / note / trap / quiz / quizzes を付与
"""
import json
import os
import re
import sys
import unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_JS = os.path.join(ROOT, 'data', 'bonbon.js')
OUT_JS = os.path.join(ROOT, 'data', 'bonbon_usage.js')
CURATED = os.path.join(ROOT, 'tools', 'bonbon_usage_curated.json')


def strip_accents(s):
    s = unicodedata.normalize('NFD', str(s or ''))
    return ''.join(c for c in s if not unicodedata.combining(c))


# 元データに混じっている明らかな打ち間違いの修正（表示前に直す）
FORM_FIXES = {
    'have an imact on A': 'have an impact on A',
    'Parden me?': 'Pardon me?',
    'wite collar': 'white collar',
    'renowable energy': 'renewable energy',
    'a spel of A': 'a spell of A',
    'ro w': 'row',
    'histɔric': 'historic',
    'adress A': 'address A',
    'a por tion of A': 'a portion of A',
    'be premissed on A': 'be premised on A',
    'stee pen A': 'steepen A',
}

# 元データ側の語法として怪しい・不自然な行は自動抽出から外す
DROP_FORMS = {
    'date with A',     # 標準は date A（他動詞）
    'awake to do',     # 用法が古風・稀
}

PLACEHOLDER_TOKENS = {'a', 'b', 'c', 'sv', 'do', 'doing', 'done', 'to', 'that', "one's", 'be', 'than', 'as'}
PREPS = {
    'of', 'to', 'for', 'with', 'from', 'in', 'on', 'at', 'into', 'about', 'against', 'between',
    'as', 'by', 'over', 'than', 'without', 'among', 'toward', 'towards', 'through', 'up', 'out',
    'off', 'down', 'after', 'before', 'under', 'during', 'since', 'upon', 'per', 'within',
}
FORM_RE = re.compile(r"^[A-Za-z][A-Za-z'()\,\.\-/ ]*$")


def clean_form(f):
    f = strip_accents(f).strip()
    f = re.sub(r'\s+', ' ', f)
    f = FORM_FIXES.get(f, f)
    return f


def is_dropped(f):
    return f in DROP_FORMS


def tokens_of(f):
    return re.findall(r"[A-Za-z']+", f)


def valid_usage_form(f):
    if not f or len(f) < 3:
        return False
    if not FORM_RE.match(f):
        return False
    if f.count('(') != f.count(')'):
        return False
    if ' ' not in f:          # check-in / pile-up のような1語（ハイフン語）は語法ではない
        return False
    toks = tokens_of(f)
    if len(toks) < 2:
        return False
    if is_dropped(f):
        return False
    low = [t.lower() for t in toks]
    has_marker = any(t in PLACEHOLDER_TOKENS for t in low) or any(t in PREPS for t in low)
    return has_marker


def clean_meaning(m):
    return re.sub(r'\s+', ' ', str(m or '').strip())


def pattern_is_nontrivial(w):
    p = clean_form(w.get('pattern') or '')
    if not p:
        return None
    ww = str(w.get('word') or '').strip()
    if p.lower().replace(' ', '') == ww.lower():
        return None
    if not FORM_RE.match(p):
        return None
    return p


def build_auto():
    raw = open(DATA_JS, encoding='utf-8').read()
    payload = raw[raw.index('=') + 1:].strip().rstrip(';')
    data = json.loads(payload)
    auto = {}
    for w in data['words']:
        pats = []
        seen = set()
        p = pattern_is_nontrivial(w)
        if p:
            line = f"{p}（{w['pos']}：{clean_meaning(w['meaning'])}）"
            pats.append(line)
            seen.add(line)
        for d in w.get('deriv', []):
            pos = d[0] if len(d) > 0 else ''
            form = clean_form(d[1] if len(d) > 1 else '')
            mean = clean_meaning(d[2] if len(d) > 2 else '')
            if not form or not valid_usage_form(form):
                continue
            # 見出し語そのままの単語系（例: 同綴異品詞）は語法ではないので除外
            if form.lower() == str(w.get('word', '')).lower():
                continue
            line = f"{form}（{pos}：{mean}）" if pos else f"{form}：{mean}"
            if line in seen:
                continue
            seen.add(line)
            pats.append(line)
        if pats:
            auto[str(w['id'])] = {'patterns': pats}
    return data, auto


def main():
    data, auto = build_auto()
    by_word = {}
    for w in data['words']:
        by_word.setdefault(w['word'], []).append(w)

    merged = {}
    for k, v in auto.items():
        merged[k] = {'patterns': list(v['patterns'])}

    errors = []
    curated = []
    if os.path.exists(CURATED):
        curated = json.load(open(CURATED, encoding='utf-8'))
    quiz_count = 0
    for item in curated:
        word = item.get('word')
        cands = by_word.get(word) or []
        if not cands:
            errors.append(f"curated: word not in bonbon.js: {word}")
            continue
        if len(cands) > 1:
            # 同綴異品詞がある場合は id 指定を必須にする
            if item.get('id') is None:
                errors.append(f"curated: ambiguous word (needs id): {word}")
                continue
            w = next((x for x in cands if x['id'] == item['id']), None)
            if not w:
                errors.append(f"curated: id {item['id']} not for word {word}")
                continue
        else:
            w = cands[0]
            if item.get('id') is not None and item['id'] != w['id']:
                errors.append(f"curated: id mismatch for {word}: {item['id']} vs {w['id']}")
                continue
        key = str(w['id'])
        ent = merged.setdefault(key, {})
        if item.get('vtvi'):
            ent['vtvi'] = item['vtvi']
        if item.get('patterns'):
            ent['patterns'] = list(item['patterns'])
        if item.get('note'):
            ent['note'] = item['note']
        if item.get('trap'):
            ent['trap'] = item['trap']
        if item.get('quiz'):
            ent['quiz'] = item['quiz']
        if item.get('quizzes'):
            ent.setdefault('quizzes', []).extend(item['quizzes'])
        # 空 patterns は省く
        if 'patterns' in ent and not ent['patterns']:
            del ent['patterns']

    # 検証
    total_quiz = 0
    for key, ent in merged.items():
        if key not in {str(w['id']) for w in data['words']}:
            errors.append(f"id {key} not in bonbon.js")
        qs = []
        if ent.get('quiz') is not None:
            qs.append(ent['quiz'])
        for q in ent.get('quizzes', []):
            qs.append(q)
        for q in qs:
            total_quiz += 1
            for fld in ('stem', 'answer', 'choices', 'ja'):
                if not q.get(fld):
                    errors.append(f"id {key}: quiz missing {fld}")
            ch = q.get('choices') or []
            if len(ch) != len(set(ch)):
                errors.append(f"id {key}: duplicate choices {ch}")
            if len(ch) != 4:
                errors.append(f"id {key}: choices must be 4: {ch}")
            if q.get('answer') not in ch:
                errors.append(f"id {key}: answer {q.get('answer')!r} not in choices {ch}")

    if errors:
        print('\n'.join('ERROR ' + e for e in errors))
        sys.exit(1)

    # id順に並べる
    ordered = {}
    for w in data['words']:
        k = str(w['id'])
        if k in merged:
            ordered[k] = merged[k]

    js = '/* ぼんたん語法データ（自動生成: tools/build_bonbon_usage.py） */\nwindow.BONBON_USAGE = ' + \
         json.dumps(ordered, ensure_ascii=False, separators=(',', ':')) + ';\n'
    with open(OUT_JS, 'w', encoding='utf-8') as fh:
        fh.write(js)

    with_usage = len(ordered)
    with_vtvi = sum(1 for e in ordered.values() if e.get('vtvi'))
    with_note = sum(1 for e in ordered.values() if e.get('note'))
    with_trap = sum(1 for e in ordered.values() if e.get('trap'))
    with_quiz_words = sum(1 for e in ordered.values() if e.get('quiz') or e.get('quizzes'))
    print(f"wrote {OUT_JS} ({os.path.getsize(OUT_JS)} bytes)")
    print(f"usage words: {with_usage} / {len(data['words'])}")
    print(f"vtvi: {with_vtvi}, note: {with_note}, trap: {with_trap}")
    print(f"quiz words: {with_quiz_words}, quiz questions: {total_quiz}")


if __name__ == '__main__':
    main()

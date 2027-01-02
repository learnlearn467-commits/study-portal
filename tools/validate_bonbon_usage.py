#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""data/bonbon_usage.js のデータ検証（単体で実行可能）。"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def load_payload(path, var):
    raw = open(path, encoding='utf-8').read()
    m = re.search(var + r'\s*=\s*', raw)
    if not m:
        raise ValueError(f'{var} not found in {path}')
    return json.loads(raw[m.end():].strip().rstrip(';'))


def main():
    bonbon = load_payload(os.path.join(ROOT, 'data', 'bonbon.js'), 'window.BONBON_DATA')
    usage = load_payload(os.path.join(ROOT, 'data', 'bonbon_usage.js'), 'window.BONBON_USAGE')
    ids = {str(w['id']) for w in bonbon['words']}
    errors = []
    quiz_total = 0
    quiz_words = 0
    for key, ent in usage.items():
        if key not in ids:
            errors.append(f'id {key} not in bonbon.js')
        if not isinstance(ent, dict):
            errors.append(f'id {key}: entry is not object')
            continue
        if 'patterns' in ent:
            if not isinstance(ent['patterns'], list) or any((not isinstance(x, str) or not x.strip()) for x in ent['patterns']):
                errors.append(f'id {key}: patterns invalid')
        for f in ('vtvi', 'note', 'trap'):
            if f in ent and (not isinstance(ent[f], str) or not ent[f].strip()):
                errors.append(f'id {key}: {f} invalid')
        qs = []
        if 'quiz' in ent:
            qs.append(ent['quiz'])
        if 'quizzes' in ent:
            if not isinstance(ent['quizzes'], list):
                errors.append(f'id {key}: quizzes not list')
            else:
                qs += ent['quizzes']
        if qs:
            quiz_words += 1
        for q in qs:
            quiz_total += 1
            if not isinstance(q, dict):
                errors.append(f'id {key}: quiz not object')
                continue
            for fld in ('stem', 'answer', 'choices', 'ja'):
                if not isinstance(q.get(fld), (str, list)) or not str(q.get(fld)).strip():
                    errors.append(f'id {key}: quiz {fld} empty')
            ch = q.get('choices')
            if not isinstance(ch, list) or len(ch) != 4:
                errors.append(f'id {key}: choices must be 4 -> {ch}')
                continue
            if any((not isinstance(c, str) or not c.strip()) for c in ch):
                errors.append(f'id {key}: empty choice -> {ch}')
            if len(set(ch)) != len(ch):
                errors.append(f'id {key}: duplicate choices -> {ch}')
            if q.get('answer') not in ch:
                errors.append(f'id {key}: answer {q.get("answer")!r} not in choices {ch}')
    if errors:
        print('\n'.join('ERROR ' + e for e in errors))
        sys.exit(1)
    print('OK data/bonbon_usage.js')
    print(f'  usage words : {len(usage)} / {len(ids)}')
    print(f'  vtvi badge  : {sum(1 for e in usage.values() if e.get("vtvi"))}')
    print(f'  note        : {sum(1 for e in usage.values() if e.get("note"))}')
    print(f'  trap        : {sum(1 for e in usage.values() if e.get("trap"))}')
    print(f'  quiz words  : {quiz_words}')
    print(f'  quiz total  : {quiz_total}')


if __name__ == '__main__':
    main()

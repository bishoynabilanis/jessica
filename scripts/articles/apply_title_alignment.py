#!/usr/bin/env python3
"""One-shot: align 37 article titles with their live YouTube titles (Dec 11 rename wave).
Replaces every verbatim occurrence of each old title with the new one across the repo.
Fails loudly if any old title is not found or any remains after the pass."""
import os, sys

PAIRS = [('Unit 2 Lesson 3 Managing Your Online Data | شرح إنجليزي تانية إعدادي ترم 1', 'Unit 2 Lesson 3 Managing Your Online Data | شرح إنجليزي تانية إعدادي ترم 1'), ('Unit 2 Lesson 4 المخترع الصغير The Little Inventor | شرح إنجليزي تانية إعدادي ترم 1', 'Unit 2 Lesson 4 المخترع الصغير The Little Inventor | شرح إنجليزي تانية إعدادي ترم 1'), ('شرح إنجليزي تالتة إعدادي الترم الأول | Review 1 Lesson 1', 'شرح إنجليزي تالتة إعدادي الترم الأول | Review 1 Lesson 1'), ('شرح إنجليزي تالتة إعدادي الترم الأول | Review 1 Lesson 2', 'شرح إنجليزي تالتة إعدادي الترم الأول | Review 1 Lesson 2'), ('شرح إنجليزي تالتة إعدادي الترم الأول | Review 1 The Story', 'شرح إنجليزي تالتة إعدادي الترم الأول | Review 1 The Story'), ('شرح إنجليزي تالتة إعدادي الترم الأول | Review 2 Lesson 1', 'شرح إنجليزي تالتة إعدادي الترم الأول | Review 2 Lesson 1'), ('شرح إنجليزي تالتة إعدادي الترم الأول | Review 2 Lesson 2', 'شرح إنجليزي تالتة إعدادي الترم الأول | Review 2 Lesson 2'), ('شرح إنجليزي تالتة إعدادي الترم الأول | Review 2 The Story', 'شرح إنجليزي تالتة إعدادي الترم الأول | Review 2 The Story'), ('شرح إنجليزي تالتة إعدادي الترم الأول | Unit 1 Lesson 1 | Beyond My Looks', 'شرح إنجليزي تالتة إعدادي الترم الأول | Unit 1 Lesson 1 | Beyond My Looks'), ('شرح إنجليزي تالتة إعدادي الترم الأول | Unit 1 Lesson 2 | Self-Discovery', 'شرح إنجليزي تالتة إعدادي الترم الأول | Unit 1 Lesson 2 | Self-Discovery'), ('شرح إنجليزي تالتة إعدادي الترم الأول | Unit 1 Lesson 3 | The Mirror Moment', 'شرح إنجليزي تالتة إعدادي الترم الأول | Unit 1 Lesson 3 | The Mirror Moment'), ('شرح إنجليزي تالتة إعدادي الترم الأول | Unit 1 Lesson 4 | The School Garden Project, Chapter One', 'شرح إنجليزي تالتة إعدادي الترم الأول | Unit 1 Lesson 4 | The School Garden Project, Chapter One'), ('شرح إنجليزي تالتة إعدادي الترم الأول | Unit 1 Lesson 6 | This Is Me', 'شرح إنجليزي تالتة إعدادي الترم الأول | Unit 1 Lesson 6 | This Is Me'), ('شرح إنجليزي تالتة إعدادي الترم الأول | Unit 2 Lesson 1 Stay Connected', 'شرح إنجليزي تالتة إعدادي الترم الأول | Unit 2 Lesson 1 Stay Connected'), ('شرح إنجليزي تالتة إعدادي الترم الأول | Unit 2 Lesson 2 Communication, Challenges and Solutions', 'شرح إنجليزي تالتة إعدادي الترم الأول | Unit 2 Lesson 2 Communication, Challenges and Solutions'), ('شرح إنجليزي تالتة إعدادي الترم الأول | Unit 2 Lesson 3 The Silent Dinner', 'شرح إنجليزي تالتة إعدادي الترم الأول | Unit 2 Lesson 3 The Silent Dinner'), ('شرح إنجليزي تالتة إعدادي الترم الأول | Unit 2 Lesson 4 | The School Garden Project, Chapter Two', 'شرح إنجليزي تالتة إعدادي الترم الأول | Unit 2 Lesson 4 | The School Garden Project, Chapter Two'), ("شرح إنجليزي تالتة إعدادي الترم الأول | Unit 2 Lesson 5 | Let's Talk", "شرح إنجليزي تالتة إعدادي الترم الأول | Unit 2 Lesson 5 | Let's Talk"), ('شرح إنجليزي تالتة إعدادي الترم الأول | Unit 2 Lesson 6 Staying Close', 'شرح إنجليزي تالتة إعدادي الترم الأول | Unit 2 Lesson 6 Staying Close'), ('شرح إنجليزي تالتة إعدادي الترم الأول | Unit 2 Assessment Corner', 'شرح إنجليزي تالتة إعدادي الترم الأول | Unit 2 Assessment Corner'), ('شرح إنجليزي تالتة إعدادي الترم الأول | Unit 3 Lesson 4 | Story Time: The School Garden Project', 'شرح إنجليزي تالتة إعدادي الترم الأول | Unit 3 Lesson 4 | Story Time: The School Garden Project'), ("شرح إنجليزي تالتة إعدادي الترم الأول | Unit 3 Lesson 5 Let's Talk", "شرح إنجليزي تالتة إعدادي الترم الأول | Unit 3 Lesson 5 Let's Talk"), ('شرح إنجليزي تالتة إعدادي الترم الأول | Unit 5 Lesson 1 Think Like a Designer', 'شرح إنجليزي تالتة إعدادي الترم الأول | Unit 5 Lesson 1 Think Like a Designer'), ('شرح إنجليزي تالتة إعدادي الترم الأول | Unit 5 Lesson 2 Dream It, Build It', 'شرح إنجليزي تالتة إعدادي الترم الأول | Unit 5 Lesson 2 Dream It, Build It'), ('شرح إنجليزي تالتة إعدادي الترم الأول | Unit 5 Lesson 3 See through Their Eyes', 'شرح إنجليزي تالتة إعدادي الترم الأول | Unit 5 Lesson 3 See through Their Eyes'), ('شرح إنجليزي تالتة إعدادي الترم الأول | Unit 5 Lesson 4 The School Garden Project, Chapter Five', 'شرح إنجليزي تالتة إعدادي الترم الأول | Unit 5 Lesson 4 The School Garden Project, Chapter Five'), ("شرح إنجليزي تالتة إعدادي الترم الأول | Unit 5 Lesson 5 Let's Talk", "شرح إنجليزي تالتة إعدادي الترم الأول | Unit 5 Lesson 5 Let's Talk"), ('شرح إنجليزي تالتة إعدادي الترم الأول | Unit 5 Lesson 6 Try, Learn, and Improve', 'شرح إنجليزي تالتة إعدادي الترم الأول | Unit 5 Lesson 6 Try, Learn, and Improve'), ('شرح إنجليزي تالتة إعدادي الترم الأول | Unit 5 Assessment Corner', 'شرح إنجليزي تالتة إعدادي الترم الأول | Unit 5 Assessment Corner'), ('شرح إنجليزي تالتة إعدادي الترم الأول | Unit 6 Lesson 1 The Power of Stories', 'شرح إنجليزي تالتة إعدادي الترم الأول | Unit 6 Lesson 1 The Power of Stories'), ('شرح إنجليزي تالتة إعدادي الترم الأول | Unit 6 Lesson 2 The Story That Helped Me', 'شرح إنجليزي تالتة إعدادي الترم الأول | Unit 6 Lesson 2 The Story That Helped Me'), ('شرح إنجليزي تالتة إعدادي الترم الأول | Unit 6 Lesson 3 Elements of a Story', 'شرح إنجليزي تالتة إعدادي الترم الأول | Unit 6 Lesson 3 Elements of a Story'), ('شرح إنجليزي تالتة إعدادي الترم الأول | Unit 6 Lesson 4 The School Garden Project, Chapter Six', 'شرح إنجليزي تالتة إعدادي الترم الأول | Unit 6 Lesson 4 The School Garden Project, Chapter Six'), ("شرح إنجليزي تالتة إعدادي الترم الأول | Unit 6 Lesson 5 Let's Talk", "شرح إنجليزي تالتة إعدادي الترم الأول | Unit 6 Lesson 5 Let's Talk"), ('شرح إنجليزي تالتة إعدادي الترم الأول | Unit 6 Lesson 6 My Own Story', 'شرح إنجليزي تالتة إعدادي الترم الأول | Unit 6 Lesson 6 My Own Story'), ('شرح إنجليزي خامسة ابتدائي الترم الأول | Unit 5 Lesson 1: The Gifts of Nature', 'شرح إنجليزي خامسة ابتدائي الترم الأول | Unit 5 Lesson 1: The Gifts of Nature'), ('شرح إنجليزي خامسة ابتدائي الترم الأول | Unit 5 Lesson 2: Metals and Minerals in Our World', 'شرح إنجليزي خامسة ابتدائي الترم الأول | Unit 5 Lesson 2: Metals and Minerals in Our World')]

root = os.path.dirname(os.path.abspath(__file__))
# repo root = ../../ from scripts/articles/
root = os.path.normpath(os.path.join(root, '..', '..'))
changed_files = set()
missing = []
for old, new in PAIRS:
    found = False
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in ('.git', 'node_modules', 'dist')]
        for fn in filenames:
            p = os.path.join(dirpath, fn)
            try:
                s = open(p, encoding='utf-8').read()
            except (UnicodeDecodeError, OSError):
                continue
            if old in s:
                found = True
                open(p, 'w', encoding='utf-8').write(s.replace(old, new))
                changed_files.add(os.path.relpath(p, root))
    if not found:
        missing.append(old)
leftover = []
for old, new in PAIRS:
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in ('.git', 'node_modules', 'dist')]
        for fn in filenames:
            p = os.path.join(dirpath, fn)
            try:
                if old in open(p, encoding='utf-8').read():
                    leftover.append((old, p))
            except (UnicodeDecodeError, OSError):
                pass
print('pairs:', len(PAIRS), 'files changed:', len(changed_files))
if missing or leftover:
    print('MISSING:', missing); print('LEFTOVER:', leftover); sys.exit(1)
print('all 37 titles replaced, no leftovers')

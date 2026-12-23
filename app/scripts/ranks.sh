#!/bin/sh
# Rebuild content/lexicon/ranks.json. Needs python with `pip install wordfreq`; pass its path as $1.
cd "$(dirname "$0")/.." && npx tsx -e "
import {readLexicon} from './scripts/lex'; import {Lexicon} from './src/engine/index'; import fs from 'node:fs'
const lx=new Lexicon(readLexicon()); const o={}; for(const k of lx.lemmas.keys()) o[k]=[...new Set(lx.forms(k).map(f=>f[0].toLowerCase()))]
fs.writeFileSync('/tmp/forms.json',JSON.stringify(o))" && "${1:-python3}" scripts/ranks.py /tmp/forms.json content/lexicon/ranks.json

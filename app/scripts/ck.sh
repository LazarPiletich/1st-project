#!/bin/sh
# Build content and show the summary plus any problems.
npx tsx scripts/build-content.ts --report > /tmp/o.txt; sed -n '/lessons, /,$p' /tmp/o.txt | cut -c1-170

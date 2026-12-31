#!/bin/bash
# usage: par.sh n "difficulties" [extra]
for d in ${2:-brote epidemia catastrofe apocalipsis}; do node tools/sim.mjs n=$1 d=$d $3 > /tmp/sim_$d.txt 2>&1 & done; wait; for d in ${2:-brote epidemia catastrofe apocalipsis}; do cat /tmp/sim_$d.txt; done

# Rubik's Cube solver

My entry in make.fun's bounty [Build the best Rubik's Cube solver, 29 November 2026](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129).

`main.ts` reads each scrambled cube (`/input/<id>/cube.txt`, a 54-letter facelet string) and writes a short move sequence that solves it (`/output/<id>/solution.txt`). Fewer moves score higher.

## How it works

It runs Kociemba's two-phase algorithm, but it does not stop at the first solution:

- **Phase 1** brings the cube into the subgroup `<U, D, R2, L2, F2, B2>`. It is pruned with three distance tables: middle-slice × corner twist, middle-slice × edge flip, and twist × flip.
- **Phase 2** solves the cube inside that subgroup, pruned with corner permutation × slice permutation and edge permutation × slice permutation.
- **Six views.** It searches the cube from all three axes, and both the cube and its inverse. A solution of any view is mapped back to the original cube.
- **Keeps looking.** After each solution it keeps searching for a strictly shorter one, until a fixed node budget is spent.

All tables are built at start-up (about 2 seconds). The repository holds no precomputed data.

The search counts nodes and never reads the clock, so two runs on the same input write the same bytes.

## Run it

Needs Node.js 22.18 or later. There are no dependencies.

```bash
MAKEFUN_INPUT_DIR=practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
```

`SOLVER_NODES` sets the node budget per cube (default 6,000,000).

On the kit's practice set it scores 715,552. The house two-phase baseline scores 564,967 there.

## License

MIT

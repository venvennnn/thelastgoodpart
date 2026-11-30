Simulated plant. 500 incidents, seeds 1..500. Generated 2026-11-30T12:49:38.387Z.
Each cell is the mean and the 95% bootstrap interval. Brier is scored for ours only.

| Metric | Hold all | Random checks | Ours |
| --- | --- | --- | --- |
| Good units held (unit-hours) | 6009.1 [5804.5, 6192.2] | 3073.0 [3042.9, 3099.4] | 3035.2 [3009.1, 3060.2] |
| Checks to isolate the cause | not isolated | 1.32 [1.23, 1.43]; 351 not isolated | 1.67 [1.56, 1.79]; 341 not isolated |
| Escaped defective units | 0.00 [0.00, 0.00] | 11.36 [4.99, 18.96] | 10.08 [3.79, 17.69] |
| Orders shipped on time | 48.4% [47.2, 49.5] | 73.7% [73.0, 74.5] | 73.6% [72.8, 74.4] |
| Brier | — | — | 0.007 [0.005, 0.010] |

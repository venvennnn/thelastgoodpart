Simulated plant. 500 incidents, seeds 1..500. Generated 2026-11-30T13:45:09.521Z.
Each cell is the mean and the 95% bootstrap interval. Brier is scored for ours only.
The primary ship-or-hold rule is unchanged: hold when the hold cost is less than or equal to the expected escape cost. Random and ours share the minutes until the last truck; a check costs its duration. Random draws uniformly from the checks that still fit.

## Easy set

Nine pallets. The first truck leaves 145 minutes after the defect is found.

| Metric | Hold all | Random checks | Ours |
| --- | --- | --- | --- |
| Good units held (unit-hours) | 6009.1 [5804.5, 6192.2] | 3151.8 [3123.1, 3183.0] | 3035.2 [3009.2, 3061.6] |
| Minutes until every pallet is decided | 0.0 [0.0, 0.0] | 42.0 [41.4, 42.7] | 37.7 [36.9, 38.6] |
| Escaped defective units | 0.00 [0.00, 0.00] | 10.08 [3.80, 16.46] | 10.08 [3.79, 17.64] |
| Orders shipped on time | 48.4% [47.2, 49.7] | 73.6% [72.8, 74.4] | 73.6% [72.8, 74.4] |
| Brier | — | — | 0.007 [0.005, 0.010] |

### Cost-rule comparison

- ours beats random on Good units held (unit-hours): random 3151.815, ours 3035.176 (intervals do not overlap)
- tie on Escaped defective units: random 10.084, ours 10.084 (intervals overlap)
- tie on Orders shipped on time: random 73.640, ours 73.640 (intervals overlap)
- ours beats random on Minutes until every pallet is decided: random 42.004, ours 37.706 (intervals do not overlap)
- not decided before the truck: random 0, ours 0

### Threshold sweep

The checks stay as the cost rule ran them. Each threshold only rescores the final order exposures: ship when p is below the threshold and the truck has not left.

Neither curve dominates. Ours is lower at 3 holdings and random at 9. On the shared holding range 3188.9–6232.9 good unit-hours, mean escaped defects are ours 0.528 and random 0.899 (21 evenly spaced holdings).

Largest threshold where ours has ≤ 0.01 escaped defects per incident: 0.08. Ours holds 3501.1 good unit-hours and lets 0.0020 defects escape. Random at the same threshold holds 3604.2 good unit-hours and lets 0.0020 defects escape.

| threshold | random good unit-hours | random escapes | ours good unit-hours | ours escapes |
| --- | --- | --- | --- | --- |
| 0.01 | 6232.9 | 0.000 | 6428.9 | 0.000 |
| 0.02 | 6232.9 | 0.000 | 6428.9 | 0.000 |
| 0.03 | 5516.4 | 0.000 | 5709.6 | 0.000 |
| 0.04 | 4273.4 | 0.002 | 4462.7 | 0.002 |
| 0.05 | 4031.2 | 0.002 | 4219.9 | 0.002 |
| 0.06 | 3939.1 | 0.002 | 4127.3 | 0.002 |
| 0.07 | 3914.1 | 0.002 | 4102.3 | 0.002 |
| 0.08 | 3604.2 | 0.002 | 3501.1 | 0.002 |
| 0.09 | 3456.4 | 3.754 | 3352.7 | 3.754 |
| 0.10 | 3190.7 | 8.844 | 3086.4 | 8.844 |
| 0.11 | 3188.9 | 10.084 | 3084.5 | 10.084 |
| 0.12 | 3188.9 | 10.084 | 3084.5 | 10.084 |
| 0.13 | 3188.9 | 10.084 | 3084.5 | 10.084 |
| 0.14 | 3188.9 | 10.084 | 3084.5 | 10.084 |
| 0.15 | 3188.9 | 10.084 | 3084.5 | 10.084 |
| 0.16 | 3188.9 | 10.084 | 3084.5 | 10.084 |
| 0.17 | 3188.9 | 10.084 | 3084.5 | 10.084 |
| 0.18 | 3188.9 | 10.084 | 3084.5 | 10.084 |
| 0.19 | 3188.9 | 10.084 | 3084.5 | 10.084 |
| 0.20 | 3188.9 | 10.084 | 3084.5 | 10.084 |
| 0.21 | 3188.9 | 10.084 | 3084.5 | 10.084 |
| 0.22 | 3188.9 | 10.084 | 3084.5 | 10.084 |
| 0.23 | 3188.9 | 10.084 | 3084.5 | 10.084 |
| 0.24 | 3188.9 | 10.084 | 3084.5 | 10.084 |
| 0.25 | 3188.9 | 10.084 | 3084.5 | 10.084 |
| 0.26 | 3188.9 | 10.084 | 3084.5 | 10.084 |
| 0.27 | 3188.9 | 10.084 | 3084.5 | 10.084 |
| 0.28 | 3188.9 | 10.084 | 3084.5 | 10.084 |
| 0.29 | 3188.9 | 10.084 | 3084.5 | 10.084 |
| 0.30 | 3188.9 | 10.084 | 3084.5 | 10.084 |

### Diagnostics

### Easy set

Candidate actions at the start: n=500, mean=2.87, min=2, max=5.
Random picked the same checks as ours: exact sequence 130/500 (26.0%), same set in any order 339/500 (67.8%).

h = good unit-hours, e = escaped defects, t = orders on time %, m = minutes until every pallet is decided.

By fault

| slice | n | hHold | hRand | hOurs | eHold | eRand | eOurs | tHold | tRand | tOurs | mHold | mRand | mOurs | brier |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| toolWear | 167 | 7264.5 | 3043.1 | 3009.3 | 0.00 | 0.00 | 0.00 | 48.1 | 80.0 | 80.0 | 0.0 on 167; 0 not before truck | 42.2 on 167; 0 not before truck | 41.3 on 167; 0 not before truck | 0.0032 |
| material | 167 | 3446.5 | 3379.4 | 3108.9 | 0.00 | 30.19 | 30.19 | 48.9 | 61.0 | 61.0 | 0.0 on 167; 0 not before truck | 41.8 on 167; 0 not before truck | 30.9 on 167; 0 not before truck | 0.0118 |
| machine | 166 | 7324.1 | 3032.2 | 2987.0 | 0.00 | 0.01 | 0.01 | 48.1 | 80.0 | 80.0 | 0.0 on 166; 0 not before truck | 42.1 on 166; 0 not before truck | 40.9 on 166; 0 not before truck | 0.0067 |

By gap rate

| slice | n | hHold | hRand | hOurs | eHold | eRand | eOurs | tHold | tRand | tOurs | mHold | mRand | mOurs | brier |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0.1 | 168 | 5361.2 | 3017.7 | 2908.6 | 0.00 | 15.07 | 15.07 | 55.1 | 73.8 | 73.8 | 0.0 on 168; 0 not before truck | 38.5 on 168; 0 not before truck | 34.3 on 168; 0 not before truck | 0.0053 |
| 0.3 | 167 | 5994.7 | 3160.5 | 3039.6 | 0.00 | 7.61 | 7.61 | 48.5 | 73.5 | 73.5 | 0.0 on 167; 0 not before truck | 42.0 on 167; 0 not before truck | 37.6 on 167; 0 not before truck | 0.0080 |
| 0.5 | 165 | 6683.3 | 3279.6 | 3159.5 | 0.00 | 7.52 | 7.52 | 41.3 | 73.6 | 73.6 | 0.0 on 165; 0 not before truck | 45.5 on 165; 0 not before truck | 41.3 on 165; 0 not before truck | 0.0085 |

By minutes to the earliest truck

| slice | n | hHold | hRand | hOurs | eHold | eRand | eOurs | tHold | tRand | tOurs | mHold | mRand | mOurs | brier |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 145 min | 500 | 6009.1 | 3151.8 | 3035.2 | 0.00 | 10.08 | 10.08 | 48.4 | 73.6 | 73.6 | 0.0 on 500; 0 not before truck | 42.0 on 500; 0 not before truck | 37.7 on 500; 0 not before truck | 0.0072 |

Escapes: shipped pallets that contained defective units. Exposure is the order probability at release.

randomChecks: 17 pallet-shipments, 5042.0 defective units, 0 could still have been held by one remaining check.
- P4 OEM-B: n=9, units=2528.0, exposure mean=0.086 [0.031, 0.100], catchable=0/9
- P5 OEM-B: n=8, units=2514.0, exposure mean=0.092 [0.089, 0.100], catchable=0/8
ours: 17 pallet-shipments, 5042.0 defective units, 0 could still have been held by one remaining check.
- P4 OEM-B: n=9, units=2528.0, exposure mean=0.086 [0.031, 0.100], catchable=0/9
- P5 OEM-B: n=8, units=2514.0, exposure mean=0.092 [0.089, 0.100], catchable=0/8

Calibration on orders with 0.05 < p < 0.95: 220 of 2500 orders, Brier 0.0765.

- p≈0.078, frequency=0.038, n=208
- p≈0.300, frequency=0.000, n=0
- p≈0.500, frequency=0.000, n=0
- p≈0.700, frequency=0.000, n=0
- p≈0.867, frequency=0.000, n=12


## Hard set

10–20 pallets, up to four uncertain rework or packing links, and 45–90 minutes until dispatch.

| Metric | Hold all | Random checks | Ours |
| --- | --- | --- | --- |
| Good units held (unit-hours) | 2379.6 [2292.8, 2466.2] | 4185.0 [4065.2, 4310.6] | 3143.1 [2994.4, 3290.7] |
| Minutes until every pallet is decided | 0.0 [0.0, 0.0] | not decided before the truck | 37.4 [34.7, 40.0]; 417 not decided before the truck |
| Escaped defective units | 0.00 [0.00, 0.00] | 61.36 [55.58, 66.77] | 115.72 [107.20, 123.98] |
| Orders shipped on time | 16.4% [15.2, 17.7] | 27.0% [25.7, 28.2] | 47.9% [45.9, 49.8] |
| Brier | — | — | 0.014 [0.011, 0.018] |

### Cost-rule comparison

- ours beats random on Good units held (unit-hours): random 4185.033, ours 3143.101 (intervals do not overlap)
- random beats ours on Escaped defective units: random 61.361, ours 115.716 (intervals do not overlap)
- ours beats random on Orders shipped on time: random 26.970, ours 47.881 (intervals do not overlap)
- not decided before the truck: random 500, ours 417

### Threshold sweep

The checks stay as the cost rule ran them. Each threshold only rescores the final order exposures: ship when p is below the threshold and the truck has not left.

The holding ranges do not overlap (ours 4008.4–4520.7, random 4562.6–4896.7), so neither curve has fewer escapes at the same holding. Least holding with zero escapes: ours 4461.9 at threshold 0.02, random 4687.2 at threshold 0.08.

Largest threshold where ours has ≤ 0.01 escaped defects per incident: 0.02. Ours holds 4461.9 good unit-hours and lets 0.0000 defects escape. Random at the same threshold holds 4880.2 good unit-hours and lets 0.0000 defects escape.

| threshold | random good unit-hours | random escapes | ours good unit-hours | ours escapes |
| --- | --- | --- | --- | --- |
| 0.01 | 4896.7 | 0.000 | 4520.7 | 0.000 |
| 0.02 | 4880.2 | 0.000 | 4461.9 | 0.000 |
| 0.03 | 4796.8 | 0.000 | 4272.2 | 0.130 |
| 0.04 | 4722.5 | 0.000 | 4160.4 | 0.130 |
| 0.05 | 4707.5 | 0.000 | 4147.6 | 0.130 |
| 0.06 | 4698.5 | 0.000 | 4136.7 | 0.130 |
| 0.07 | 4688.7 | 0.000 | 4128.1 | 0.130 |
| 0.08 | 4687.2 | 0.000 | 4122.0 | 0.130 |
| 0.09 | 4660.7 | 0.128 | 4067.8 | 0.450 |
| 0.10 | 4641.4 | 0.376 | 4053.8 | 0.450 |
| 0.11 | 4636.2 | 0.376 | 4042.5 | 0.450 |
| 0.12 | 4612.1 | 0.376 | 4025.7 | 0.450 |
| 0.13 | 4607.5 | 0.376 | 4025.7 | 0.450 |
| 0.14 | 4595.2 | 0.376 | 4021.7 | 0.450 |
| 0.15 | 4590.6 | 0.376 | 4016.7 | 0.450 |
| 0.16 | 4589.1 | 0.376 | 4015.2 | 0.450 |
| 0.17 | 4589.1 | 0.376 | 4015.2 | 0.450 |
| 0.18 | 4589.1 | 0.376 | 4015.2 | 0.450 |
| 0.19 | 4589.1 | 0.376 | 4015.2 | 0.450 |
| 0.20 | 4589.1 | 0.376 | 4011.8 | 0.450 |
| 0.21 | 4589.1 | 0.376 | 4011.8 | 0.450 |
| 0.22 | 4589.1 | 0.376 | 4011.8 | 0.450 |
| 0.23 | 4586.0 | 0.376 | 4011.8 | 0.450 |
| 0.24 | 4586.0 | 0.376 | 4011.8 | 0.450 |
| 0.25 | 4586.0 | 0.376 | 4011.8 | 0.450 |
| 0.26 | 4583.0 | 0.376 | 4011.8 | 0.450 |
| 0.27 | 4583.0 | 0.376 | 4011.8 | 0.450 |
| 0.28 | 4583.0 | 0.376 | 4011.8 | 0.450 |
| 0.29 | 4579.9 | 0.512 | 4010.6 | 0.849 |
| 0.30 | 4562.6 | 0.886 | 4008.4 | 0.849 |

### Diagnostics

### Hard set

Candidate actions at the start: n=500, mean=7.50, min=5, max=12.
Random picked the same checks as ours: exact sequence 1/500 (0.2%), same set in any order 21/500 (4.2%).

h = good unit-hours, e = escaped defects, t = orders on time %, m = minutes until every pallet is decided.

By fault

| slice | n | hHold | hRand | hOurs | eHold | eRand | eOurs | tHold | tRand | tOurs | mHold | mRand | mOurs | brier |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| toolWear | 167 | 2921.4 | 4569.0 | 3481.5 | 0.00 | 53.24 | 88.50 | 16.6 | 29.1 | 49.6 | 0.0 on 167; 0 not before truck | not decided (167) | 45.4 on 15; 152 not before truck | 0.0132 |
| material | 167 | 1249.2 | 3364.6 | 2016.0 | 0.00 | 79.08 | 180.75 | 16.1 | 22.7 | 51.7 | 0.0 on 167; 0 not before truck | not decided (167) | 34.8 on 56; 111 not before truck | 0.0122 |
| machine | 166 | 2971.7 | 4624.2 | 3936.6 | 0.00 | 51.70 | 77.68 | 16.7 | 29.2 | 42.3 | 0.0 on 166; 0 not before truck | not decided (166) | 39.4 on 12; 154 not before truck | 0.0177 |

By gap rate

| slice | n | hHold | hRand | hOurs | eHold | eRand | eOurs | tHold | tRand | tOurs | mHold | mRand | mOurs | brier |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0.1 | 168 | 2149.1 | 4018.9 | 2817.1 | 0.00 | 69.83 | 123.82 | 20.7 | 31.2 | 53.9 | 0.0 on 168; 0 not before truck | not decided (168) | 34.4 on 45; 123 not before truck | 0.0031 |
| 0.3 | 167 | 2409.7 | 4209.3 | 3238.6 | 0.00 | 60.55 | 110.33 | 15.6 | 26.7 | 46.2 | 0.0 on 167; 0 not before truck | not decided (167) | 38.4 on 22; 145 not before truck | 0.0151 |
| 0.5 | 165 | 2583.8 | 4329.6 | 3378.4 | 0.00 | 53.56 | 112.92 | 13.0 | 22.9 | 43.4 | 0.0 on 165; 0 not before truck | not decided (165) | 44.6 on 16; 149 not before truck | 0.0250 |

By minutes to the earliest truck

| slice | n | hHold | hRand | hOurs | eHold | eRand | eOurs | tHold | tRand | tOurs | mHold | mRand | mOurs | brier |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 45 min | 32 | 2328.8 | 4181.0 | 2983.1 | 0.00 | 54.89 | 105.80 | 16.1 | 26.1 | 49.0 | 0.0 on 32; 0 not before truck | not decided (32) | 32.0 on 5; 27 not before truck | 0.0174 |
| 46 min | 32 | 2402.1 | 4162.2 | 3409.2 | 0.00 | 69.18 | 108.80 | 16.9 | 25.6 | 42.1 | 0.0 on 32; 0 not before truck | not decided (32) | 29.2 on 5; 27 not before truck | 0.0228 |
| 47 min | 32 | 2390.0 | 4453.2 | 3040.5 | 0.00 | 51.95 | 118.73 | 16.1 | 22.9 | 50.0 | 0.0 on 32; 0 not before truck | not decided (32) | 31.7 on 3; 29 not before truck | 0.0118 |
| 48 min | 32 | 2362.7 | 4433.6 | 3445.3 | 0.00 | 50.31 | 107.50 | 16.2 | 20.5 | 40.3 | 0.0 on 32; 0 not before truck | not decided (32) | 38.5 on 4; 28 not before truck | 0.0056 |
| 49 min | 31 | 2317.3 | 4135.5 | 3187.6 | 0.00 | 57.90 | 106.35 | 18.0 | 28.5 | 47.0 | 0.0 on 31; 0 not before truck | not decided (31) | 35.4 on 5; 26 not before truck | 0.0195 |
| 50 min | 31 | 2332.9 | 4249.5 | 3092.8 | 0.00 | 63.90 | 119.52 | 16.4 | 25.4 | 49.2 | 0.0 on 31; 0 not before truck | not decided (31) | 37.2 on 5; 26 not before truck | 0.0311 |
| 51 min | 31 | 2419.5 | 4231.2 | 3370.1 | 0.00 | 64.37 | 106.06 | 14.2 | 26.4 | 44.8 | 0.0 on 31; 0 not before truck | not decided (31) | 29.5 on 4; 27 not before truck | 0.0214 |
| 52 min | 31 | 2363.7 | 3961.5 | 3208.2 | 0.00 | 67.59 | 110.31 | 13.9 | 31.7 | 46.3 | 0.0 on 31; 0 not before truck | not decided (31) | 23.8 on 6; 25 not before truck | 0.0165 |
| 53 min | 31 | 2450.0 | 3951.9 | 3503.3 | 0.00 | 70.15 | 101.69 | 17.9 | 31.5 | 42.1 | 0.0 on 31; 0 not before truck | not decided (31) | 35.0 on 2; 29 not before truck | 0.0016 |
| 54 min | 31 | 2457.3 | 4358.3 | 3126.1 | 0.00 | 43.42 | 107.61 | 15.7 | 23.4 | 47.2 | 0.0 on 31; 0 not before truck | not decided (31) | 38.0 on 5; 26 not before truck | 0.0163 |
| 55 min | 31 | 2250.3 | 4161.2 | 3231.0 | 0.00 | 61.29 | 120.65 | 17.0 | 25.6 | 44.6 | 0.0 on 31; 0 not before truck | not decided (31) | 43.5 on 4; 27 not before truck | 0.0103 |
| 56 min | 31 | 2360.1 | 4353.4 | 3004.7 | 0.00 | 60.81 | 128.19 | 15.6 | 24.5 | 52.3 | 0.0 on 31; 0 not before truck | not decided (31) | 41.0 on 7; 24 not before truck | 0.0170 |
| 57 min | 31 | 2504.3 | 3982.5 | 2988.5 | 0.00 | 81.14 | 139.78 | 13.9 | 31.8 | 51.4 | 0.0 on 31; 0 not before truck | not decided (31) | 40.7 on 6; 25 not before truck | 0.0127 |
| 58 min | 31 | 2316.9 | 3780.4 | 2585.9 | 0.00 | 79.82 | 143.98 | 18.4 | 34.8 | 58.4 | 0.0 on 31; 0 not before truck | not decided (31) | 43.9 on 7; 24 not before truck | 0.0067 |
| 59 min | 31 | 2476.7 | 4084.1 | 3199.1 | 0.00 | 60.24 | 104.21 | 17.6 | 29.8 | 47.3 | 0.0 on 31; 0 not before truck | not decided (31) | 40.3 on 7; 24 not before truck | 0.0131 |
| 60 min | 31 | 2341.7 | 4465.1 | 2904.5 | 0.00 | 45.43 | 122.98 | 19.1 | 23.5 | 54.5 | 0.0 on 31; 0 not before truck | not decided (31) | 46.4 on 8; 23 not before truck | 0.0062 |

Escapes: shipped pallets that contained defective units. Exposure is the order probability at release.

randomChecks: 489 pallet-shipments, 30680.3 defective units, 0 could still have been held by one remaining check.
- H7 ORD-7: n=201, units=12838.0, exposure mean=1.000 [1.000, 1.000], catchable=0/201
- H19 ORD-9: n=68, units=4369.0, exposure mean=1.000 [1.000, 1.000], catchable=0/68
- H13 ORD-6: n=51, units=3253.0, exposure mean=1.000 [1.000, 1.000], catchable=0/51
- H8 ORD-8: n=44, units=2813.5, exposure mean=0.904 [0.091, 1.000], catchable=0/44
- H6 ORD-6: n=21, units=1346.5, exposure mean=0.893 [0.550, 1.000], catchable=0/21
- H13 ORD-5: n=20, units=1283.5, exposure mean=1.000 [1.000, 1.000], catchable=0/20
- H5 ORD-5: n=19, units=611.8, exposure mean=0.879 [0.083, 1.000], catchable=0/19
- H4 ORD-4: n=15, units=959.0, exposure mean=0.967 [0.550, 1.000], catchable=0/15
- H10 ORD-5: n=15, units=980.0, exposure mean=0.997 [0.969, 1.000], catchable=0/15
- H10 ORD-10: n=15, units=952.5, exposure mean=0.991 [0.968, 1.000], catchable=0/15
- H14 ORD-6: n=9, units=582.5, exposure mean=0.997 [0.974, 1.000], catchable=0/9
- H16 ORD-6: n=5, units=314.0, exposure mean=0.994 [0.968, 1.000], catchable=0/5
- H16 ORD-7: n=2, units=126.5, exposure mean=1.000 [1.000, 1.000], catchable=0/2
- H8 ORD-3: n=1, units=67.0, exposure mean=1.000 [1.000, 1.000], catchable=0/1
- H14 ORD-5: n=1, units=62.5, exposure mean=0.970 [0.970, 0.970], catchable=0/1
- H16 ORD-8: n=1, units=63.5, exposure mean=0.296 [0.296, 0.296], catchable=0/1
- H14 ORD-7: n=1, units=57.5, exposure mean=1.000 [1.000, 1.000], catchable=0/1
ours: 930 pallet-shipments, 57857.8 defective units, 0 could still have been held by one remaining check.
- H7 ORD-7: n=263, units=16829.5, exposure mean=1.000 [1.000, 1.000], catchable=0/263
- H19 ORD-9: n=87, units=5584.0, exposure mean=1.000 [1.000, 1.000], catchable=0/87
- H8 ORD-8: n=69, units=4421.5, exposure mean=0.966 [0.028, 1.000], catchable=0/69
- H4 ORD-4: n=65, units=4177.0, exposure mean=0.955 [0.550, 1.000], catchable=0/65
- H13 ORD-6: n=65, units=4143.5, exposure mean=1.000 [1.000, 1.000], catchable=0/65
- H13 ORD-5: n=56, units=3567.5, exposure mean=1.000 [1.000, 1.000], catchable=0/56
- H1 ORD-1: n=50, units=3018.5, exposure mean=0.990 [0.880, 1.000], catchable=0/50
- H5 ORD-5: n=34, units=1088.5, exposure mean=0.843 [0.083, 1.000], catchable=0/34
- H2 ORD-2: n=32, units=2039.5, exposure mean=0.965 [0.563, 1.000], catchable=0/32
- H6 ORD-6: n=30, units=1905.0, exposure mean=0.886 [0.550, 1.000], catchable=0/30
- H13 ORD-3: n=20, units=1271.0, exposure mean=1.000 [1.000, 1.000], catchable=0/20
- H14 ORD-6: n=20, units=1293.5, exposure mean=0.955 [0.287, 1.000], catchable=0/20
- H16 ORD-6: n=19, units=1188.5, exposure mean=0.992 [0.969, 1.000], catchable=0/19
- H10 ORD-3: n=17, units=1096.5, exposure mean=0.991 [0.974, 1.000], catchable=0/17
- H14 ORD-5: n=16, units=1010.0, exposure mean=0.990 [0.969, 1.000], catchable=0/16
- H10 ORD-5: n=15, units=980.0, exposure mean=0.939 [0.642, 1.000], catchable=0/15
- H10 ORD-10: n=15, units=952.5, exposure mean=0.943 [0.287, 1.000], catchable=0/15
- H7 ORD-2: n=14, units=892.0, exposure mean=1.000 [1.000, 1.000], catchable=0/14
- H8 ORD-3: n=14, units=894.0, exposure mean=0.942 [0.642, 1.000], catchable=0/14
- H3 ORD-3: n=11, units=348.3, exposure mean=0.771 [0.083, 1.000], catchable=0/11
- H10 ORD-4: n=5, units=325.0, exposure mean=0.989 [0.974, 0.993], catchable=0/5
- H13 ORD-4: n=4, units=252.5, exposure mean=1.000 [1.000, 1.000], catchable=0/4
- H10 ORD-2: n=3, units=200.0, exposure mean=0.993 [0.992, 0.993], catchable=0/3
- H8 ORD-2: n=2, units=125.0, exposure mean=0.993 [0.993, 0.993], catchable=0/2
- H6 ORD-1: n=1, units=61.0, exposure mean=1.000 [1.000, 1.000], catchable=0/1
- H16 ORD-7: n=1, units=64.0, exposure mean=1.000 [1.000, 1.000], catchable=0/1
- H8 ORD-1: n=1, units=67.5, exposure mean=0.976 [0.976, 0.976], catchable=0/1
- H14 ORD-4: n=1, units=62.0, exposure mean=0.992 [0.992, 0.992], catchable=0/1

Calibration on orders with 0.05 < p < 0.95: 474 of 3856 orders, Brier 0.1030.

- p≈0.091, frequency=0.049, n=243
- p≈0.317, frequency=0.273, n=22
- p≈0.544, frequency=0.550, n=60
- p≈0.655, frequency=0.435, n=23
- p≈0.884, frequency=0.905, n=126


Trade-off plot: public/validation/tradeoff.svg

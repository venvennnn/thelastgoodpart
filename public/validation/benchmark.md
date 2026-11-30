# Benchmark parameters, locked before the run

These values were chosen before this run and were not adjusted afterward.

| Parameter | Value | Role |
| --- | --- | --- |
| maxShipExposure | 0.02 | Product rule for every policy. An order with exposure above this is held. Settings label: "no knowingly nonconforming shipments". The cost comparison only chooses ship or hold for orders at or below this cap. |
| escapeCostPerDefective | 40 | Settings assumption, "Escape cost per defective unit". Logged here. Not changed in this run. |
| holdCostPerUnitHour | 0.5 | Unchanged. |
| holdHours | 6 | Unchanged. Used by the cost comparison, not by the unit-hour metric. |
| truckMissPenalty | 4000 | Unchanged. |

Simulated plant. 500 incidents, seeds 1..500. Generated 2026-11-30T14:43:15.774Z.
Each cell is the mean and the 95% bootstrap interval. Brier is scored for ours only.
An order above the exposure cap is held. Below the cap, hold when the hold cost is less than or equal to the expected escape cost. Random and ours share the minutes until the last truck; a check costs its duration. Random draws uniformly from the checks that still fit.

## Hold-time accounting

The metric is the same function for every policy. Hold time starts at detection. It ends at release, or at the shift end (20:00) when the pallet is not released. A pallet whose truck has already left is not released, so it runs to that same shift-end cap. Released good shafts still count for the hours until the decision. The sums below match the scored total, so the metric was not changed.

Hold-all releases at detection, so the good shafts it ships add zero hours. The checking policies release later, so those shafts add the time until the decision, and pallets they keep add the full window to 20:00.

Hard seed 1. Detection 14:05, shift end 20:00, window 5.917 h.

- Hold all decided 14:05, scored 3641.7 good unit-hours, escapes 0.00.
  - H1 ORD-1: 80 units, 18.5 good, 14:05–20:00, 5.917 h, 109.5 unit-hours.
  - H2 ORD-2: 80 units, 18.5 good, 14:05–20:00, 5.917 h, 109.5 unit-hours.
  - H3 ORD-3: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - H4 ORD-4: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - H5 ORD-5: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - H6 ORD-1: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - H7 ORD-2: 80 units, 18.5 good, 14:05–20:00, 5.917 h, 109.5 unit-hours.
  - H8 ORD-3: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - H9 ORD-4: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - H10 ORD-5: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - held pallets 10.
- Random checks decided 15:11, scored 3641.7 good unit-hours, escapes 0.00.
  - H1 ORD-1: 80 units, 18.5 good, 14:05–20:00, 5.917 h, 109.5 unit-hours, truck already gone.
  - H2 ORD-2: 80 units, 18.5 good, 14:05–20:00, 5.917 h, 109.5 unit-hours, truck already gone.
  - H3 ORD-3: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours, truck already gone.
  - H4 ORD-4: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - H5 ORD-5: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - H6 ORD-1: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours, truck already gone.
  - H7 ORD-2: 80 units, 18.5 good, 14:05–20:00, 5.917 h, 109.5 unit-hours, truck already gone.
  - H8 ORD-3: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours, truck already gone.
  - H9 ORD-4: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - H10 ORD-5: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - held pallets 10.
- Ours decided 14:05, scored 3641.7 good unit-hours, escapes 0.00.
  - H1 ORD-1: 80 units, 18.5 good, 14:05–20:00, 5.917 h, 109.5 unit-hours.
  - H2 ORD-2: 80 units, 18.5 good, 14:05–20:00, 5.917 h, 109.5 unit-hours.
  - H3 ORD-3: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - H4 ORD-4: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - H5 ORD-5: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - H6 ORD-1: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - H7 ORD-2: 80 units, 18.5 good, 14:05–20:00, 5.917 h, 109.5 unit-hours.
  - H8 ORD-3: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - H9 ORD-4: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - H10 ORD-5: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - held pallets 10.

Hard seed 2. Detection 14:05, shift end 20:00, window 5.917 h.

- Hold all decided 14:05, scored 479.3 good unit-hours, escapes 0.00.
  - H1 ORD-1: 80 units, 11.0 good, 14:05–20:00, 5.917 h, 65.1 unit-hours.
  - H2 ORD-2: 80 units, 15.0 good, 14:05–20:00, 5.917 h, 88.8 unit-hours.
  - H4 ORD-4: 80 units, 14.5 good, 14:05–20:00, 5.917 h, 85.8 unit-hours.
  - H7 ORD-1: 80 units, 11.0 good, 14:05–20:00, 5.917 h, 65.1 unit-hours.
  - H8 ORD-2: 80 units, 15.0 good, 14:05–20:00, 5.917 h, 88.8 unit-hours.
  - H10 ORD-4: 80 units, 14.5 good, 14:05–20:00, 5.917 h, 85.8 unit-hours.
  - held pallets 6.
- Random checks decided 15:17, scored 2468.6 good unit-hours, escapes 0.00.
  - H1 ORD-1: 80 units, 11.0 good, 14:05–20:00, 5.917 h, 65.1 unit-hours, truck already gone.
  - H2 ORD-2: 80 units, 15.0 good, 14:05–20:00, 5.917 h, 88.8 unit-hours, truck already gone.
  - H3 ORD-3: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours, truck already gone.
  - H4 ORD-4: 80 units, 14.5 good, 14:05–20:00, 5.917 h, 85.8 unit-hours, truck already gone.
  - H5 ORD-5: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours, truck already gone.
  - H7 ORD-1: 80 units, 11.0 good, 14:05–20:00, 5.917 h, 65.1 unit-hours, truck already gone.
  - H8 ORD-2: 80 units, 15.0 good, 14:05–20:00, 5.917 h, 88.8 unit-hours, truck already gone.
  - H9 ORD-3: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours, truck already gone.
  - H10 ORD-4: 80 units, 14.5 good, 14:05–20:00, 5.917 h, 85.8 unit-hours, truck already gone.
  - H11 ORD-5: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours, truck already gone.
  - held pallets 10.
- Ours decided 14:41, scored 719.3 good unit-hours, escapes 0.00.
  - H1 ORD-1: 80 units, 11.0 good, 14:05–20:00, 5.917 h, 65.1 unit-hours.
  - H2 ORD-2: 80 units, 15.0 good, 14:05–20:00, 5.917 h, 88.8 unit-hours.
  - H4 ORD-4: 80 units, 14.5 good, 14:05–20:00, 5.917 h, 85.8 unit-hours.
  - H7 ORD-1: 80 units, 11.0 good, 14:05–20:00, 5.917 h, 65.1 unit-hours.
  - H8 ORD-2: 80 units, 15.0 good, 14:05–20:00, 5.917 h, 88.8 unit-hours.
  - H10 ORD-4: 80 units, 14.5 good, 14:05–20:00, 5.917 h, 85.8 unit-hours.
  - held pallets 6.

Hard seed 3. Detection 14:05, shift end 20:00, window 5.917 h.

- Hold all decided 14:05, scored 2100.4 good unit-hours, escapes 0.00.
  - H1 ORD-1: 80 units, 17.5 good, 14:05–20:00, 5.917 h, 103.5 unit-hours.
  - H2 ORD-2: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - H4 ORD-4: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - H7 ORD-1: 80 units, 17.5 good, 14:05–20:00, 5.917 h, 103.5 unit-hours.
  - H8 ORD-2: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - H10 ORD-4: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - held pallets 6.
- Random checks decided 15:11, scored 3399.1 good unit-hours, escapes 0.00.
  - H1 ORD-1: 80 units, 17.5 good, 14:05–20:00, 5.917 h, 103.5 unit-hours, truck already gone.
  - H2 ORD-2: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours, truck already gone.
  - H3 ORD-3: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours, truck already gone.
  - H4 ORD-4: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours, truck already gone.
  - H7 ORD-1: 80 units, 17.5 good, 14:05–20:00, 5.917 h, 103.5 unit-hours, truck already gone.
  - H8 ORD-2: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours, truck already gone.
  - H9 ORD-3: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours, truck already gone.
  - H10 ORD-4: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours, truck already gone.
  - held pallets 8.
- Ours decided 15:05, scored 3367.1 good unit-hours, escapes 0.00.
  - H1 ORD-1: 80 units, 17.5 good, 14:05–20:00, 5.917 h, 103.5 unit-hours, truck already gone.
  - H2 ORD-2: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours, truck already gone.
  - H3 ORD-3: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours, truck already gone.
  - H4 ORD-4: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - H7 ORD-1: 80 units, 17.5 good, 14:05–20:00, 5.917 h, 103.5 unit-hours, truck already gone.
  - H8 ORD-2: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours, truck already gone.
  - H9 ORD-3: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours, truck already gone.
  - H10 ORD-4: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - held pallets 8.

Hard seed 4. Detection 14:05, shift end 20:00, window 5.917 h.

- Hold all decided 14:05, scored 4615.0 good unit-hours, escapes 0.00.
  - H1 ORD-1: 80 units, 15.0 good, 14:05–20:00, 5.917 h, 88.8 unit-hours.
  - H2 ORD-2: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - H3 ORD-3: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - H4 ORD-4: 80 units, 15.0 good, 14:05–20:00, 5.917 h, 88.8 unit-hours.
  - H5 ORD-5: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - H6 ORD-6: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - H7 ORD-7: 80 units, 15.0 good, 14:05–20:00, 5.917 h, 88.8 unit-hours.
  - H8 ORD-1: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - H9 ORD-2: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - H10 ORD-3: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - H11 ORD-4: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - H12 ORD-5: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - H13 ORD-6: 80 units, 15.0 good, 14:05–20:00, 5.917 h, 88.8 unit-hours.
  - held pallets 13.
- Random checks decided 15:23, scored 4615.0 good unit-hours, escapes 0.00.
  - H1 ORD-1: 80 units, 15.0 good, 14:05–20:00, 5.917 h, 88.8 unit-hours, truck already gone.
  - H2 ORD-2: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours, truck already gone.
  - H3 ORD-3: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours, truck already gone.
  - H4 ORD-4: 80 units, 15.0 good, 14:05–20:00, 5.917 h, 88.8 unit-hours, truck already gone.
  - H5 ORD-5: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours, truck already gone.
  - H6 ORD-6: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours, truck already gone.
  - H7 ORD-7: 80 units, 15.0 good, 14:05–20:00, 5.917 h, 88.8 unit-hours.
  - H8 ORD-1: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours, truck already gone.
  - H9 ORD-2: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours, truck already gone.
  - H10 ORD-3: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours, truck already gone.
  - H11 ORD-4: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours, truck already gone.
  - H12 ORD-5: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours, truck already gone.
  - H13 ORD-6: 80 units, 15.0 good, 14:05–20:00, 5.917 h, 88.8 unit-hours, truck already gone.
  - held pallets 13.
- Ours decided 15:10, scored 3841.7 good unit-hours, escapes 0.00.
  - H1 ORD-1: 80 units, 15.0 good, 14:05–20:00, 5.917 h, 88.8 unit-hours, truck already gone.
  - H2 ORD-2: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours, truck already gone.
  - H3 ORD-3: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours, truck already gone.
  - H4 ORD-4: 80 units, 15.0 good, 14:05–20:00, 5.917 h, 88.8 unit-hours, truck already gone.
  - H6 ORD-6: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - H7 ORD-7: 80 units, 15.0 good, 14:05–20:00, 5.917 h, 88.8 unit-hours.
  - H8 ORD-1: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours, truck already gone.
  - H9 ORD-2: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours, truck already gone.
  - H10 ORD-3: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours, truck already gone.
  - H11 ORD-4: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours, truck already gone.
  - H13 ORD-6: 80 units, 15.0 good, 14:05–20:00, 5.917 h, 88.8 unit-hours.
  - held pallets 11.

Hard seed 5. Detection 14:05, shift end 20:00, window 5.917 h.

- Hold all decided 14:05, scored 3433.1 good unit-hours, escapes 0.00.
  - H1 ORD-1: 80 units, 14.5 good, 14:05–20:00, 5.917 h, 85.8 unit-hours.
  - H2 ORD-2: 80 units, 20.5 good, 14:05–20:00, 5.917 h, 121.3 unit-hours.
  - H3 ORD-3: 80 units, 47.3 good, 14:05–20:00, 5.917 h, 279.6 unit-hours.
  - H4 ORD-4: 80 units, 14.0 good, 14:05–20:00, 5.917 h, 82.8 unit-hours.
  - H5 ORD-5: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - H6 ORD-6: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - H7 ORD-7: 80 units, 14.5 good, 14:05–20:00, 5.917 h, 85.8 unit-hours.
  - H8 ORD-1: 80 units, 20.5 good, 14:05–20:00, 5.917 h, 121.3 unit-hours.
  - H9 ORD-2: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - H10 ORD-3: 80 units, 14.0 good, 14:05–20:00, 5.917 h, 82.8 unit-hours.
  - H11 ORD-4: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - H12 ORD-5: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - H13 ORD-6: 80 units, 14.5 good, 14:05–20:00, 5.917 h, 85.8 unit-hours.
  - H14 ORD-7: 80 units, 20.5 good, 14:05–20:00, 5.917 h, 121.3 unit-hours.
  - held pallets 14.
- Random checks decided 15:23, scored 3433.1 good unit-hours, escapes 0.00.
  - H1 ORD-1: 80 units, 14.5 good, 14:05–20:00, 5.917 h, 85.8 unit-hours, truck already gone.
  - H2 ORD-2: 80 units, 20.5 good, 14:05–20:00, 5.917 h, 121.3 unit-hours, truck already gone.
  - H3 ORD-3: 80 units, 47.3 good, 14:05–20:00, 5.917 h, 279.6 unit-hours, truck already gone.
  - H4 ORD-4: 80 units, 14.0 good, 14:05–20:00, 5.917 h, 82.8 unit-hours, truck already gone.
  - H5 ORD-5: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours, truck already gone.
  - H6 ORD-6: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours, truck already gone.
  - H7 ORD-7: 80 units, 14.5 good, 14:05–20:00, 5.917 h, 85.8 unit-hours.
  - H8 ORD-1: 80 units, 20.5 good, 14:05–20:00, 5.917 h, 121.3 unit-hours, truck already gone.
  - H9 ORD-2: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours, truck already gone.
  - H10 ORD-3: 80 units, 14.0 good, 14:05–20:00, 5.917 h, 82.8 unit-hours, truck already gone.
  - H11 ORD-4: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours, truck already gone.
  - H12 ORD-5: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours, truck already gone.
  - H13 ORD-6: 80 units, 14.5 good, 14:05–20:00, 5.917 h, 85.8 unit-hours, truck already gone.
  - H14 ORD-7: 80 units, 20.5 good, 14:05–20:00, 5.917 h, 121.3 unit-hours.
  - held pallets 14.
- Ours decided 14:22, scored 2531.8 good unit-hours, escapes 0.00.
  - H1 ORD-1: 80 units, 14.5 good, 14:05–20:00, 5.917 h, 85.8 unit-hours.
  - H2 ORD-2: 80 units, 20.5 good, 14:05–20:00, 5.917 h, 121.3 unit-hours.
  - H3 ORD-3: 80 units, 47.3 good, 14:05–20:00, 5.917 h, 279.6 unit-hours.
  - H4 ORD-4: 80 units, 14.0 good, 14:05–20:00, 5.917 h, 82.8 unit-hours.
  - H6 ORD-6: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - H7 ORD-7: 80 units, 14.5 good, 14:05–20:00, 5.917 h, 85.8 unit-hours.
  - H8 ORD-1: 80 units, 20.5 good, 14:05–20:00, 5.917 h, 121.3 unit-hours.
  - H9 ORD-2: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - H10 ORD-3: 80 units, 14.0 good, 14:05–20:00, 5.917 h, 82.8 unit-hours.
  - H11 ORD-4: 80 units, 80.0 good, 14:05–20:00, 5.917 h, 473.3 unit-hours.
  - H13 ORD-6: 80 units, 14.5 good, 14:05–20:00, 5.917 h, 85.8 unit-hours.
  - H14 ORD-7: 80 units, 20.5 good, 14:05–20:00, 5.917 h, 121.3 unit-hours.
  - held pallets 12.

## Easy set

Nine pallets. The first truck leaves 145 minutes after the defect is found.

| Metric | Hold all | Random checks | Ours |
| --- | --- | --- | --- |
| Good units held (unit-hours) | 6446.9 [6203.8, 6662.4] | 6232.9 [6057.8, 6393.3] | 5834.0 [5660.3, 6001.6] |
| Minutes until every pallet is decided | 0.0 [0.0, 0.0] | 42.0 [41.4, 42.7] | 37.6 [36.6, 38.5] |
| Escaped defective units | 0.00 [0.00, 0.00] | 0.00 [0.00, 0.00] | 0.00 [0.00, 0.00] |
| Orders shipped on time | 48.4% [47.2, 49.7] | 57.2% [56.6, 57.8] | 60.0% [60.0, 60.0] |
| Brier | — | — | 0.005 [0.003, 0.007] |

| Metric | Hold all | Random checks | Ours |
| --- | --- | --- | --- |
| Good unit-hours at zero escapes | 6446.9 [6224.0, 6650.1] | 6232.9 [6059.8, 6396.8] | 5834.0 [5668.5, 6001.5] |
| Reduction vs hold-all | — | 3.3% [1.5, 5.3] | 9.5% [7.4, 11.5] |
| Reduction vs random | — | — | 6.4% [5.4, 7.4] |

Good unit-hours at zero escapes is, per incident, the smallest total among the policy's own decision and release caps of 0, 0.01, and 0.02 that lets no defective unit escape. A positive reduction means fewer good unit-hours than that baseline. A negative reduction means more.

### Cost-rule comparison

- ours beats random on Good units held (unit-hours): random 6232.900, ours 5833.973 (intervals do not overlap)
- tie on Escaped defective units: random 0.000, ours 0.000 (intervals overlap)
- ours beats random on Orders shipped on time: random 57.200, ours 60.000 (intervals do not overlap)
- ours beats random on Minutes until every pallet is decided: random 42.004, ours 37.584 (intervals do not overlap)
- not decided before the truck: random 0, ours 0

### Threshold sweep

The checks stay as the cost rule ran them. Each threshold only rescores the final order exposures: ship when p is below the threshold and the truck has not left.

Neither curve dominates. Ours is lower at 12 holdings and random at 4. On the shared holding range 3188.9–5834.0 good unit-hours, mean escaped defects are ours 1.258 and random 0.987 (21 evenly spaced holdings).

Largest threshold where ours has ≤ 0.01 escaped defects per incident: 0.08. Ours holds 3729.7 good unit-hours and lets 0.0020 defects escape. Random at the same threshold holds 3604.2 good unit-hours and lets 0.0020 defects escape.

| threshold | random good unit-hours | random escapes | ours good unit-hours | ours escapes |
| --- | --- | --- | --- | --- |
| 0.01 | 6232.9 | 0.000 | 5834.0 | 0.000 |
| 0.02 | 6232.9 | 0.000 | 5834.0 | 0.000 |
| 0.03 | 5516.4 | 0.000 | 5191.8 | 0.000 |
| 0.04 | 4273.4 | 0.002 | 4105.4 | 0.002 |
| 0.05 | 4031.2 | 0.002 | 3896.6 | 0.002 |
| 0.06 | 3939.1 | 0.002 | 3804.9 | 0.002 |
| 0.07 | 3914.1 | 0.002 | 3787.9 | 0.002 |
| 0.08 | 3604.2 | 0.002 | 3729.7 | 0.002 |
| 0.09 | 3456.4 | 3.754 | 3582.4 | 3.754 |
| 0.10 | 3190.7 | 8.844 | 3335.4 | 7.588 |
| 0.11 | 3188.9 | 10.084 | 3265.2 | 8.828 |
| 0.12 | 3188.9 | 10.084 | 3172.7 | 8.828 |
| 0.13 | 3188.9 | 10.084 | 3120.1 | 8.828 |
| 0.14 | 3188.9 | 10.084 | 3111.7 | 8.828 |
| 0.15 | 3188.9 | 10.084 | 3086.1 | 8.828 |
| 0.16 | 3188.9 | 10.084 | 3077.7 | 8.828 |
| 0.17 | 3188.9 | 10.084 | 3069.4 | 8.828 |
| 0.18 | 3188.9 | 10.084 | 3069.4 | 8.828 |
| 0.19 | 3188.9 | 10.084 | 3069.4 | 8.828 |
| 0.20 | 3188.9 | 10.084 | 3069.4 | 8.828 |
| 0.21 | 3188.9 | 10.084 | 3069.4 | 8.828 |
| 0.22 | 3188.9 | 10.084 | 3061.0 | 8.828 |
| 0.23 | 3188.9 | 10.084 | 3061.0 | 8.828 |
| 0.24 | 3188.9 | 10.084 | 3061.0 | 8.828 |
| 0.25 | 3188.9 | 10.084 | 3061.0 | 8.828 |
| 0.26 | 3188.9 | 10.084 | 3061.0 | 8.828 |
| 0.27 | 3188.9 | 10.084 | 3061.0 | 8.828 |
| 0.28 | 3188.9 | 10.084 | 3061.0 | 8.828 |
| 0.29 | 3188.9 | 10.084 | 3057.7 | 11.400 |
| 0.30 | 3188.9 | 10.084 | 3035.7 | 15.216 |

### Diagnostics

### Easy set

Candidate actions at the start: n=500, mean=2.87, min=2, max=5.
Random picked the same checks as ours: exact sequence 114/500 (22.8%), same set in any order 304/500 (60.8%).

h = good unit-hours, e = escaped defects, t = orders on time %, m = minutes until every pallet is decided.

By fault

| slice | n | hHold | hRand | hOurs | eHold | eRand | eOurs | tHold | tRand | tOurs | mHold | mRand | mOurs | brier |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| toolWear | 167 | 7760.5 | 7484.8 | 7191.1 | 0.00 | 0.00 | 0.00 | 48.1 | 57.4 | 60.0 | 0.0 on 167; 0 not before truck | 42.2 on 167; 0 not before truck | 41.3 on 167; 0 not before truck | 0.0005 |
| material | 167 | 3862.8 | 3695.3 | 3138.2 | 0.00 | 0.00 | 0.00 | 48.9 | 57.4 | 60.0 | 0.0 on 167; 0 not before truck | 41.8 on 167; 0 not before truck | 30.4 on 167; 0 not before truck | 0.0105 |
| machine | 166 | 7725.1 | 7526.3 | 7180.6 | 0.00 | 0.00 | 0.00 | 48.1 | 56.9 | 60.0 | 0.0 on 166; 0 not before truck | 42.1 on 166; 0 not before truck | 41.1 on 166; 0 not before truck | 0.0025 |

By gap rate

| slice | n | hHold | hRand | hOurs | eHold | eRand | eOurs | tHold | tRand | tOurs | mHold | mRand | mOurs | brier |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0.1 | 168 | 5537.3 | 5976.2 | 5744.6 | 0.00 | 0.00 | 0.00 | 55.1 | 58.8 | 60.0 | 0.0 on 168; 0 not before truck | 38.5 on 168; 0 not before truck | 34.2 on 168; 0 not before truck | 0.0041 |
| 0.3 | 167 | 6428.7 | 6204.5 | 5832.3 | 0.00 | 0.00 | 0.00 | 48.5 | 57.5 | 60.0 | 0.0 on 167; 0 not before truck | 42.0 on 167; 0 not before truck | 37.5 on 167; 0 not before truck | 0.0037 |
| 0.5 | 165 | 7391.5 | 6523.1 | 5926.6 | 0.00 | 0.00 | 0.00 | 41.3 | 55.3 | 60.0 | 0.0 on 165; 0 not before truck | 45.5 on 165; 0 not before truck | 41.1 on 165; 0 not before truck | 0.0057 |

By minutes to the earliest truck

| slice | n | hHold | hRand | hOurs | eHold | eRand | eOurs | tHold | tRand | tOurs | mHold | mRand | mOurs | brier |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 145 min | 500 | 6446.9 | 6232.9 | 5834.0 | 0.00 | 0.00 | 0.00 | 48.4 | 57.2 | 60.0 | 0.0 on 500; 0 not before truck | 42.0 on 500; 0 not before truck | 37.6 on 500; 0 not before truck | 0.0045 |

Escapes: shipped pallets that contained defective units. Exposure is the order probability at release.

randomChecks: 0 pallet-shipments, 0.0 defective units, 0 could still have been held by one remaining check.
ours: 0 pallet-shipments, 0.0 defective units, 0 could still have been held by one remaining check.

Reliability bins, all orders:

- p≈0.010, frequency=0.004, n=1836
- p≈0.286, frequency=0.667, n=9
- p≈0.421, frequency=0.000, n=1
- p≈0.700, frequency=0.000, n=0
- p≈0.997, frequency=1.000, n=654

Calibration on orders with 0.05 < p < 0.95: 114 of 2500 orders, Brier 0.0883.

- p≈0.095, frequency=0.067, n=104
- p≈0.286, frequency=0.667, n=9
- p≈0.421, frequency=0.000, n=1
- p≈0.700, frequency=0.000, n=0
- p≈0.900, frequency=0.000, n=0


## Hard set

10–20 pallets, up to four uncertain rework or packing links, and 45–90 minutes until dispatch.

| Metric | Hold all | Random checks | Ours |
| --- | --- | --- | --- |
| Good units held (unit-hours) | 4169.7 [4040.1, 4300.6] | 4880.2 [4747.9, 5009.7] | 4211.3 [4085.1, 4337.8] |
| Minutes until every pallet is decided | 0.0 [0.0, 0.0] | not decided before the truck | 29.5 [27.5, 31.4]; 245 not decided before the truck |
| Escaped defective units | 0.00 [0.00, 0.00] | 0.00 [0.00, 0.00] | 0.00 [0.00, 0.00] |
| Orders shipped on time | 16.4% [15.2, 17.7] | 8.7% [7.8, 9.7] | 18.5% [17.4, 19.7] |
| Brier | — | — | 0.044 [0.039, 0.049] |

| Metric | Hold all | Random checks | Ours |
| --- | --- | --- | --- |
| Good unit-hours at zero escapes | 4169.7 [4034.3, 4304.8] | 4880.2 [4750.5, 5015.0] | 4211.3 [4072.7, 4354.1] |
| Reduction vs hold-all | — | -17.0% [-18.8, -15.4] | -1.0% [-2.3, 0.4] |
| Reduction vs random | — | — | 13.7% [12.5, 14.9] |

Good unit-hours at zero escapes is, per incident, the smallest total among the policy's own decision and release caps of 0, 0.01, and 0.02 that lets no defective unit escape. A positive reduction means fewer good unit-hours than that baseline. A negative reduction means more.

### Cost-rule comparison

- ours beats random on Good units held (unit-hours): random 4880.187, ours 4211.270 (intervals do not overlap)
- tie on Escaped defective units: random 0.000, ours 0.000 (intervals overlap)
- ours beats random on Orders shipped on time: random 8.678, ours 18.527 (intervals do not overlap)
- not decided before the truck: random 500, ours 245

### Threshold sweep

The checks stay as the cost rule ran them. Each threshold only rescores the final order exposures: ship when p is below the threshold and the truck has not left.

The holding ranges do not overlap (ours 3643.3–4224.8, random 4562.6–4896.7), so neither curve has fewer escapes at the same holding. Least holding with zero escapes: ours 4128.3 at threshold 0.10, random 4687.2 at threshold 0.08.

Largest threshold where ours has ≤ 0.01 escaped defects per incident: 0.10. Ours holds 4128.3 good unit-hours and lets 0.0000 defects escape. Random at the same threshold holds 4641.4 good unit-hours and lets 0.3760 defects escape.

| threshold | random good unit-hours | random escapes | ours good unit-hours | ours escapes |
| --- | --- | --- | --- | --- |
| 0.01 | 4896.7 | 0.000 | 4224.8 | 0.000 |
| 0.02 | 4880.2 | 0.000 | 4211.3 | 0.000 |
| 0.03 | 4796.8 | 0.000 | 4180.7 | 0.000 |
| 0.04 | 4722.5 | 0.000 | 4173.1 | 0.000 |
| 0.05 | 4707.5 | 0.000 | 4169.9 | 0.000 |
| 0.06 | 4698.5 | 0.000 | 4168.4 | 0.000 |
| 0.07 | 4688.7 | 0.000 | 4168.4 | 0.000 |
| 0.08 | 4687.2 | 0.000 | 4168.4 | 0.000 |
| 0.09 | 4660.7 | 0.128 | 4149.3 | 0.000 |
| 0.10 | 4641.4 | 0.376 | 4128.3 | 0.000 |
| 0.11 | 4636.2 | 0.376 | 4042.6 | 0.130 |
| 0.12 | 4612.1 | 0.376 | 3890.0 | 0.130 |
| 0.13 | 4607.5 | 0.376 | 3827.9 | 0.130 |
| 0.14 | 4595.2 | 0.376 | 3803.0 | 0.130 |
| 0.15 | 4590.6 | 0.376 | 3782.2 | 0.130 |
| 0.16 | 4589.1 | 0.376 | 3775.2 | 0.130 |
| 0.17 | 4589.1 | 0.376 | 3775.2 | 0.130 |
| 0.18 | 4589.1 | 0.376 | 3766.3 | 0.130 |
| 0.19 | 4589.1 | 0.376 | 3758.3 | 0.130 |
| 0.20 | 4589.1 | 0.376 | 3751.9 | 0.130 |
| 0.21 | 4589.1 | 0.376 | 3745.5 | 0.130 |
| 0.22 | 4589.1 | 0.376 | 3745.5 | 0.130 |
| 0.23 | 4586.0 | 0.376 | 3734.5 | 0.130 |
| 0.24 | 4586.0 | 0.376 | 3731.4 | 0.130 |
| 0.25 | 4586.0 | 0.376 | 3730.1 | 0.190 |
| 0.26 | 4583.0 | 0.376 | 3726.9 | 0.190 |
| 0.27 | 4583.0 | 0.376 | 3726.9 | 0.190 |
| 0.28 | 4583.0 | 0.376 | 3723.7 | 0.190 |
| 0.29 | 4579.9 | 0.512 | 3696.1 | 1.627 |
| 0.30 | 4562.6 | 0.886 | 3643.3 | 3.251 |

### Diagnostics

### Hard set

Candidate actions at the start: n=500, mean=7.50, min=5, max=12.
Random picked the same checks as ours: exact sequence 0/500 (0.0%), same set in any order 9/500 (1.8%).

h = good unit-hours, e = escaped defects, t = orders on time %, m = minutes until every pallet is decided.

By fault

| slice | n | hHold | hRand | hOurs | eHold | eRand | eOurs | tHold | tRand | tOurs | mHold | mRand | mOurs | brier |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| toolWear | 167 | 4712.7 | 5365.1 | 4759.1 | 0.00 | 0.00 | 0.00 | 16.6 | 10.0 | 18.7 | 0.0 on 167; 0 not before truck | not decided (167) | 32.0 on 79; 88 not before truck | 0.0288 |
| material | 167 | 3026.3 | 3807.5 | 3034.8 | 0.00 | 0.00 | 0.00 | 16.1 | 6.7 | 18.4 | 0.0 on 167; 0 not before truck | not decided (167) | 28.7 on 98; 69 not before truck | 0.0392 |
| machine | 166 | 4773.8 | 5471.5 | 4843.7 | 0.00 | 0.00 | 0.00 | 16.7 | 9.3 | 18.5 | 0.0 on 166; 0 not before truck | not decided (166) | 28.1 on 78; 88 not before truck | 0.0634 |

By gap rate

| slice | n | hHold | hRand | hOurs | eHold | eRand | eOurs | tHold | tRand | tOurs | mHold | mRand | mOurs | brier |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0.1 | 168 | 3941.0 | 4822.0 | 4098.2 | 0.00 | 0.00 | 0.00 | 20.7 | 10.7 | 20.9 | 0.0 on 168; 0 not before truck | not decided (168) | 28.5 on 109; 59 not before truck | 0.0424 |
| 0.3 | 167 | 4223.7 | 4862.0 | 4245.8 | 0.00 | 0.00 | 0.00 | 15.6 | 9.2 | 18.3 | 0.0 on 167; 0 not before truck | not decided (167) | 30.4 on 80; 87 not before truck | 0.0403 |
| 0.5 | 165 | 4348.0 | 4957.8 | 4291.4 | 0.00 | 0.00 | 0.00 | 13.0 | 6.1 | 16.4 | 0.0 on 165; 0 not before truck | not decided (165) | 30.2 on 66; 99 not before truck | 0.0487 |

By minutes to the earliest truck

| slice | n | hHold | hRand | hOurs | eHold | eRand | eOurs | tHold | tRand | tOurs | mHold | mRand | mOurs | brier |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 45 min | 32 | 4192.6 | 4870.4 | 4156.1 | 0.00 | 0.00 | 0.00 | 16.1 | 8.6 | 19.0 | 0.0 on 32; 0 not before truck | not decided (32) | 20.5 on 12; 20 not before truck | 0.0448 |
| 46 min | 32 | 4103.1 | 4875.9 | 4246.8 | 0.00 | 0.00 | 0.00 | 16.9 | 6.6 | 16.5 | 0.0 on 32; 0 not before truck | not decided (32) | 27.8 on 12; 20 not before truck | 0.0443 |
| 47 min | 32 | 4239.0 | 4964.6 | 4312.3 | 0.00 | 0.00 | 0.00 | 16.1 | 8.2 | 17.7 | 0.0 on 32; 0 not before truck | not decided (32) | 29.9 on 10; 22 not before truck | 0.0376 |
| 48 min | 32 | 4108.1 | 4928.8 | 4173.6 | 0.00 | 0.00 | 0.00 | 16.2 | 6.1 | 17.6 | 0.0 on 32; 0 not before truck | not decided (32) | 29.9 on 19; 13 not before truck | 0.0421 |
| 49 min | 31 | 4088.5 | 4828.0 | 4159.0 | 0.00 | 0.00 | 0.00 | 18.0 | 9.7 | 19.8 | 0.0 on 31; 0 not before truck | not decided (31) | 29.5 on 18; 13 not before truck | 0.0522 |
| 50 min | 31 | 4165.2 | 4950.5 | 4397.2 | 0.00 | 0.00 | 0.00 | 16.4 | 7.5 | 15.1 | 0.0 on 31; 0 not before truck | not decided (31) | 27.1 on 16; 15 not before truck | 0.0492 |
| 51 min | 31 | 4297.6 | 4904.6 | 4163.6 | 0.00 | 0.00 | 0.00 | 14.2 | 7.8 | 18.4 | 0.0 on 31; 0 not before truck | not decided (31) | 27.7 on 16; 15 not before truck | 0.0456 |
| 52 min | 31 | 4333.3 | 4734.5 | 4259.6 | 0.00 | 0.00 | 0.00 | 13.9 | 11.3 | 17.5 | 0.0 on 31; 0 not before truck | not decided (31) | 23.2 on 15; 16 not before truck | 0.0517 |
| 53 min | 31 | 4099.1 | 4852.0 | 4148.9 | 0.00 | 0.00 | 0.00 | 17.9 | 9.0 | 20.2 | 0.0 on 31; 0 not before truck | not decided (31) | 32.2 on 13; 18 not before truck | 0.0344 |
| 54 min | 31 | 4213.2 | 4889.2 | 4321.2 | 0.00 | 0.00 | 0.00 | 15.7 | 9.5 | 17.1 | 0.0 on 31; 0 not before truck | not decided (31) | 32.2 on 15; 16 not before truck | 0.0496 |
| 55 min | 31 | 4097.9 | 4864.4 | 4141.6 | 0.00 | 0.00 | 0.00 | 17.0 | 7.4 | 19.3 | 0.0 on 31; 0 not before truck | not decided (31) | 30.2 on 13; 18 not before truck | 0.0343 |
| 56 min | 31 | 4238.1 | 5042.4 | 4360.3 | 0.00 | 0.00 | 0.00 | 15.6 | 6.0 | 16.6 | 0.0 on 31; 0 not before truck | not decided (31) | 31.1 on 20; 11 not before truck | 0.0407 |
| 57 min | 31 | 4367.1 | 4990.5 | 4267.7 | 0.00 | 0.00 | 0.00 | 13.9 | 7.6 | 18.2 | 0.0 on 31; 0 not before truck | not decided (31) | 28.8 on 19; 12 not before truck | 0.0468 |
| 58 min | 31 | 4011.7 | 4679.4 | 3903.3 | 0.00 | 0.00 | 0.00 | 18.4 | 12.2 | 23.5 | 0.0 on 31; 0 not before truck | not decided (31) | 35.4 on 18; 13 not before truck | 0.0337 |
| 59 min | 31 | 4110.5 | 4810.4 | 4212.1 | 0.00 | 0.00 | 0.00 | 17.6 | 10.8 | 19.1 | 0.0 on 31; 0 not before truck | not decided (31) | 29.2 on 19; 12 not before truck | 0.0549 |
| 60 min | 31 | 4051.8 | 4893.4 | 4155.3 | 0.00 | 0.00 | 0.00 | 19.1 | 10.7 | 20.9 | 0.0 on 31; 0 not before truck | not decided (31) | 33.8 on 20; 11 not before truck | 0.0389 |

Escapes: shipped pallets that contained defective units. Exposure is the order probability at release.

randomChecks: 0 pallet-shipments, 0.0 defective units, 0 could still have been held by one remaining check.
ours: 0 pallet-shipments, 0.0 defective units, 0 could still have been held by one remaining check.

Reliability bins, all orders:

- p≈0.032, frequency=0.002, n=1325
- p≈0.329, frequency=0.169, n=313
- p≈0.484, frequency=0.034, n=88
- p≈0.648, frequency=0.632, n=340
- p≈0.997, frequency=0.997, n=1790

Calibration on orders with 0.05 < p < 0.95: 1104 of 3856 orders, Brier 0.1495.

- p≈0.120, frequency=0.009, n=334
- p≈0.329, frequency=0.169, n=313
- p≈0.484, frequency=0.034, n=88
- p≈0.648, frequency=0.632, n=340
- p≈0.878, frequency=0.828, n=29


Trade-off plot: public/validation/tradeoff.svg

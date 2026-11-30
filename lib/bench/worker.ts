import type { Assumptions } from "../types";
import { runBenchmark, type BenchmarkReport } from "./policies";

interface WorkerRequest {
  n: number;
  gapRate: number;
  assumptions: Assumptions;
}

const ctx = self as unknown as {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
  postMessage: (data: BenchmarkReport) => void;
};

ctx.onmessage = (event) => {
  const { n, gapRate, assumptions } = event.data;
  ctx.postMessage(runBenchmark(n, assumptions, gapRate));
};

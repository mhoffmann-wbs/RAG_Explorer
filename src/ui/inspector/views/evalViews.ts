// Views for the Ragas evaluation lane: test set, dataset row, judge, one per metric, scorecard.
import type { ViewRegistry } from '.'
import {
  AnswerCorrectnessView,
  ContextPrecisionView,
  ContextRecallView,
  DatasetView,
  FaithfulnessView,
  JudgeView,
  ScorecardView,
  TestSetView,
} from './eval/EvalViews'

export const EVAL_VIEWS: ViewRegistry = {
  testset: TestSetView,
  dataset: DatasetView,
  judge: JudgeView,
  faithfulness: FaithfulnessView,
  'answer-correctness': AnswerCorrectnessView,
  'context-precision': ContextPrecisionView,
  'context-recall': ContextRecallView,
  scorecard: ScorecardView,
}

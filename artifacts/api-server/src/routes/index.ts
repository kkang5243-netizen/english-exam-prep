import { Router, type IRouter } from "express";
import healthRouter from "./health";
import worksheetsRouter from "./worksheets";
import worksheetEssayRouter from "./worksheet-essay";
import worksheetVocabGrammarRouter from "./worksheet-vocab-grammar";
import worksheetHardExamRouter from "./worksheet-hard-exam";
import worksheetFoldersRouter from "./worksheet-folders";
import examsRouter from "./exams";
import schoolProfilesRouter, { seedDefaultSchoolProfile } from "./school-profiles";
import mockExamsRouter from "./mock-exams";

void seedDefaultSchoolProfile();

const router: IRouter = Router();

router.use(healthRouter);
router.use(worksheetsRouter);
router.use(worksheetEssayRouter);
router.use(worksheetVocabGrammarRouter);
router.use(worksheetHardExamRouter);
router.use(worksheetFoldersRouter);
router.use(examsRouter);
router.use(schoolProfilesRouter);
router.use(mockExamsRouter);

export default router;

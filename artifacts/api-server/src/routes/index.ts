import { Router, type IRouter } from "express";
import healthRouter from "./health";
import tasksRouter from "./tasks";
import lookupsRouter from "./lookups";
import summaryRouter from "./summary";

const router: IRouter = Router();

router.use(healthRouter);
router.use(tasksRouter);
router.use(lookupsRouter);
router.use(summaryRouter);

export default router;

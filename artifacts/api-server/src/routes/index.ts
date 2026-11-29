import { Router, type IRouter } from "express";
import healthRouter from "./health";
import manchaRouter from "./mancha";
import progressRouter from "./progress";
import authRouter from "./auth";
import candidateReviewsRouter from "./candidate-reviews";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(candidateReviewsRouter);
router.use(manchaRouter);
router.use(progressRouter);

export default router;

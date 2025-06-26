import { Router } from 'express';
import ExampleController from '../controllers/example.controller';

const router = Router();

router.get('/', ExampleController.getAllExamples);

router.post('/', ExampleController.createExample);

export default router;

import { Router } from 'express';
import { CATEGORIES, BRANDS, MODELS, PROBLEMS, problemsFor } from '../knowledge.js';
import { PLANS } from '../licenses.js';

export default function catalogRoutes() {
  const router = Router();

  router.get('/catalog', (req, res) => {
    res.json({
      categories: CATEGORIES,
      brands: BRANDS,
      models: MODELS,
      plans: Object.values(PLANS).filter((plan) => plan.code !== 'admin'),
      problemCount: PROBLEMS.length,
    });
  });

  router.get('/problems', (req, res) => {
    const category = req.query.category;
    res.json({
      problems: problemsFor(category).map((problem) => ({
        id: problem.id,
        title: problem.title,
        risk: problem.risk,
        categories: problem.categories,
        questions: (problem.questions || []).map((question) => ({
          id: question.id,
          question: question.question,
          options: (question.options || []).map((option) => ({ value: option.value, label: option.label })),
        })),
      })),
    });
  });

  return router;
}

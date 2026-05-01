import { Router } from 'express';
import { createIssueSchema, listQuerySchema, updateIssueSchema } from '../lib/validation';
import { createIssue, getIssue, listIssues, updateIssue } from '../services/issues';

const router = Router();

router.post('/', async (req, res, next) => {
  try {
    const data = createIssueSchema.parse(req.body);
    const issue = await createIssue(data);
    res.status(201).json(issue);
  } catch (err) {
    next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const filters = listQuerySchema.parse(req.query);
    const issues = await listIssues(filters);
    res.status(200).json(issues);
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const issue = await getIssue(req.params.id);
    if (!issue) {
      res.status(404).json({ error: 'NotFound', message: `Issue ${req.params.id} not found` });
      return;
    }
    res.status(200).json(issue);
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const data = updateIssueSchema.parse(req.body);
    const issue = await updateIssue(req.params.id, data);
    if (!issue) {
      res.status(404).json({ error: 'NotFound', message: `Issue ${req.params.id} not found` });
      return;
    }
    res.status(200).json(issue);
  } catch (err) {
    next(err);
  }
});

export default router;

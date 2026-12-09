import { Router } from 'express';
import {
  getDiseaseBySlugOrId,
  getMedicineBySlugOrId,
  listDiseases,
  listMedicines,
} from './library.controller.js';

const router = Router();

router.get('/diseases', listDiseases);
router.get('/diseases/:slugOrId', getDiseaseBySlugOrId);
router.get('/medicines', listMedicines);
router.get('/medicines/:slugOrId', getMedicineBySlugOrId);

export const libraryRoutes = router;

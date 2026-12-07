import { Router } from 'express';
import {
  getPublicDoctors,
  getPublicDoctorById,
  getPublicSpecialties,
} from './doctors.controller.js';
import { getPublicDoctorSlots } from '../schedule/schedule.controller.js';

const router = Router();

// Public doctor discovery directory
router.get('/', getPublicDoctors);

// Available public specialties
router.get('/specialties', getPublicSpecialties);

// Public doctor availability slots
router.get('/:id/slots', getPublicDoctorSlots);

// Public doctor profile by ID
router.get('/:id', getPublicDoctorById);

export const doctorRoutes = router;

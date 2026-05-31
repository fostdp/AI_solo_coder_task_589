import express, { type Request, type Response } from 'express';
import { db } from '../database.js';

const router = express.Router();

router.get('/', (req: Request, res: Response) => {
  try {
    const records = db.getAllRecords();
    res.status(200).json(records);
  } catch (error) {
    console.error('Error getting records:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get records',
    });
  }
});

router.get('/:id', (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    const record = db.getRecordById(id);
    
    if (!record) {
      return res.status(404).json({
        success: false,
        error: 'Record not found',
      });
    }
    
    res.status(200).json(record);
  } catch (error) {
    console.error('Error getting record:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get record',
    });
  }
});

router.post('/', (req: Request, res: Response) => {
  try {
    const {
      timestamp,
      duration,
      lightIntensity,
      protonGradient,
      cyclesCompleted,
      totalOxygen,
      finalScore,
      efficiency,
      sStateDistribution,
      avgProductInhibition,
      sStateTimeSeries,
      protonTimeSeries,
    } = req.body;

    if (
      timestamp === undefined ||
      lightIntensity === undefined ||
      protonGradient === undefined ||
      cyclesCompleted === undefined ||
      totalOxygen === undefined ||
      finalScore === undefined ||
      efficiency === undefined
    ) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields',
      });
    }

    const id = db.addRecord({
      timestamp,
      duration: duration || 0,
      lightIntensity,
      protonGradient,
      cyclesCompleted,
      totalOxygen,
      finalScore,
      efficiency,
      sStateDistribution: sStateDistribution || { S0: 0, S1: 0, S2: 0, S3: 0, S4: 0 },
      avgProductInhibition: avgProductInhibition !== undefined ? avgProductInhibition : 1.0,
      sStateTimeSeries,
      protonTimeSeries,
    });

    res.status(201).json({
      success: true,
      id,
    });
  } catch (error) {
    console.error('Error adding record:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to add record',
    });
  }
});

router.delete('/:id', (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    const success = db.deleteRecord(id);
    
    if (!success) {
      return res.status(404).json({
        success: false,
        error: 'Record not found',
      });
    }
    
    res.status(200).json({
      success: true,
    });
  } catch (error) {
    console.error('Error deleting record:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete record',
    });
  }
});

export default router;

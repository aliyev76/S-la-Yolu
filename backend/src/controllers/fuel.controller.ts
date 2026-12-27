import { Request, Response } from 'express';
import { FuelService } from '../services/fuel.service';

const fuelService = new FuelService();

export async function getFuelPrices(req: Request, res: Response): Promise<void> {
  try {
    const refresh = req.query.refresh === 'true';
    const data = await fuelService.getCorridorFuelPrices(refresh);
    res.json(data);
  } catch (err) {
    console.error('Error fetching corridor fuel prices:', err);
    res.status(500).json({ error: 'Güncel yakıt fiyatları alınamadı.' });
  }
}

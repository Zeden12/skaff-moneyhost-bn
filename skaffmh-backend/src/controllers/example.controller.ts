import { Request, Response } from 'express';
import ExampleService from '../services/example.service';

export default class ExampleController {
  public static async getAllExamples(req: Request, res: Response): Promise<void> {
    try {
      const examples = await ExampleService.getAllExamples();
      res.status(200).json({ success: true, data: examples });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Server Error' });
    }
  }

  public static async createExample(req: Request, res: Response): Promise<void> {
    try {
      const { name } = req.body;

      if (!name) {
        res.status(400).json({ success: false, error: 'Please provide a name' });
        return;
      }

      const example = await ExampleService.createExample(name);
      res.status(201).json({ success: true, data: example });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Server Error' });
    }
  }
}

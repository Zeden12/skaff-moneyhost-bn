import Example, { IExample } from '../models/example.model';

export default class ExampleService {
  public static async getAllExamples(): Promise<IExample[]> {
    try {
      return await Example.find().sort({ createdAt: -1 });
    } catch (error) {
      throw error;
    }
  }

  public static async createExample(name: string): Promise<IExample> {
    try {
      return await Example.create({ name });
    } catch (error) {
      throw error;
    }
  }
}

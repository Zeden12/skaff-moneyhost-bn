import Company from '../models/company.model';

export default class CompanyService {
  public static async createCompanyByAdmin({
    name,
    type,
    location,
    email,
    password,
  }: {
    name: string;
    type: string;
    location: string;
    email: string;
    password: string;
  }) {
    return Company.create({ name, type, location, email, password });
  }
}

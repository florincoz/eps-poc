import 'reflect-metadata';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { getEpsDatabaseOptions } from './eps-database.options';

export default new DataSource({
  ...getEpsDatabaseOptions(),
  migrations: [join(__dirname, 'migrations', '*.{js,ts}')],
});

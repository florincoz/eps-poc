import 'reflect-metadata';
import { Logger } from '@nestjs/common';

// Keep the expected fallback warnings that services log out of the test output.
Logger.overrideLogger(false);

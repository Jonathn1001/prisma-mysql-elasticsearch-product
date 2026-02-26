// src/worker/worker.module.ts

import { Module } from '@nestjs/common';
import { WorkerService } from './worker.service';
import { PrismaModule } from '../prisma/prisma.module'; 
import { SearchModule } from '../search/search.module'; 

@Module({
  imports: [PrismaModule, SearchModule], // <--- KHAI BÁO Ở ĐÂY
  providers: [WorkerService],
})
export class WorkerModule {}

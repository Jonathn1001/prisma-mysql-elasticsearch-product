import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProductDto } from './dto/create-product.dto';
import { SyncService } from '../sync/sync.service';

@Injectable()
export class ProductService {
  private readonly logger = new Logger(ProductService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly syncService: SyncService, // <--- Replaces AmqpConnection
  ) {}

  async createProduct(dto: CreateProductDto) {
    // Use a transaction to ensure all operations either succeed or fail together
    const newProduct = await this.prisma.$transaction(async (tx) => {
      // 1. Create SPU (main product)
      const product = await tx.product.create({
        data: {
          name: dto.name,
          // Generate a unique slug to avoid duplicates
          slug: dto.name.toLowerCase().replace(/\s+/g, '-') + `-${Date.now()}`,
          description: dto.description,
        },
      });

      // 2. Iterate over each variant (SKU) sent in the request
      for (const variantDto of dto.variants) {
        // Array to hold join-table data, used in step 4
        const variantOptionsForJoinTable: { optionValueId: string }[] = [];

        // 3. For each option of the SKU (e.g., Color: Blue), find or create (upsert)
        for (const optionDto of variantDto.options) {
          // Find or create the `Option` (e.g., "Color", "Size")
          const option = await tx.option.upsert({
            where: { name: optionDto.optionName },
            update: {},
            create: { name: optionDto.optionName },
          });

          // Find or create the `OptionValue` (e.g., "Blue", "M")
          const optionValue = await tx.optionValue.upsert({
            where: {
              // Use the composite unique key defined in the schema
              optionId_value: {
                optionId: option.id,
                value: optionDto.optionValue,
              },
            },
            update: {},
            create: { optionId: option.id, value: optionDto.optionValue },
          });

          // Append the OptionValue ID to the array to prepare the link
          variantOptionsForJoinTable.push({
            optionValueId: optionValue.id,
          });
        }

        // 4. Create the SKU and link it to the processed options via the join table
        await tx.productVariant.create({
          data: {
            productId: product.id, // Link to the SPU
            sku: variantDto.sku,
            price: variantDto.price,
            stockQuantity: variantDto.stockQuantity,
            // Prisma will automatically create records in the ProductVariantOptionValue join table
            options: {
              create: variantOptionsForJoinTable,
            },
          },
        });
      }

      // Return the newly created main product
      return product;
    });

    // 5. After the transaction succeeds, trigger the sync (fire-and-forget)
    // this.syncService.syncProductToEs(newProduct.id);
    void this.syncService.syncSpu(newProduct.id);
    this.logger.log(
      `Sync job for product ${newProduct.id} has been dispatched.`,
    );

    return {
      message: 'Product created successfully. Sync in progress...',
      productId: newProduct.id,
    };
  }
}

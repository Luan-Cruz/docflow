import { IsInt, Max, Min } from 'class-validator';
import { ReceiveDocumentDto } from './receive-document.dto';

export class MoveDocumentDto extends ReceiveDocumentDto {
  @IsInt()
  @Min(1)
  @Max(2147483647)
  toSectorId: number;
}

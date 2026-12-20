import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateTaskDto } from './create-task.dto';

const validateBody = (body: unknown) =>
  validate(plainToInstance(CreateTaskDto, body));

describe('CreateTaskDto', () => {
  it('accepts a valid title', async () => {
    expect(await validateBody({ title: 'Write tests' })).toHaveLength(0);
  });

  it('trims the title', () => {
    const dto = plainToInstance(CreateTaskDto, { title: '  Write tests  ' });

    expect(dto.title).toBe('Write tests');
  });

  it.each([
    ['missing', {}],
    ['empty', { title: '' }],
    ['whitespace only', { title: '   ' }],
    ['not a string', { title: 42 }],
    ['too long', { title: 'a'.repeat(201) }],
  ])('rejects a title that is %s', async (_label, body) => {
    const errors = await validateBody(body);

    expect(errors).toHaveLength(1);
    expect(errors[0].property).toBe('title');
  });
});

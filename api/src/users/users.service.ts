import { Injectable, NotFoundException } from '@nestjs/common';

@Injectable()
export class UsersService {
  private users = [
    { id: 1, name: 'Luan' },
    { id: 2, name: 'Vinicius' },
  ];
  private nextId = 3;
  findAll() {
    return this.users;
  }

  count() {
    return { total: this.findAll().length };
  }

  findOne(id: number) {
    const user = this.findAll().find((user) => user.id === id);

    if (!user) {
      throw new NotFoundException('Usuário não encontrado');
    }

    return user;
  }

  create(name: string) {
    const newUser = {
      id: this.nextId++,
      name: name,
    };

    this.users.push(newUser);

    return newUser;
  }

  update(id: number, name: string) {
    const user = this.findOne(id);

    user.name = name;

    return user;
  }

  remove(id: number) {
    const user = this.findOne(id);

    this.users = this.users.filter((item) => item.id !== id);

    return user;
  }
}

import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { SqlDatabase } from '../database/sql/database.js';
import { UpdateMenuGroupDto } from './dto/update-menu-group.dto.js';
import { MenuGroup } from '../products/menu-group.js';

export interface MenuGroupRecord {
  id: MenuGroup;
  name: string;
  description: string;
  sortOrder: number;
}

export interface BaristaMenuGroupRecord extends MenuGroupRecord {
  productCount: number;
}

const columns = 'g.id,g.name,g.description,g.sortOrder';
const isMenuGroup = (id: string): id is MenuGroup =>
  (Object.values(MenuGroup) as string[]).includes(id);

@Injectable()
export class MenuGroupsService {
  constructor(@Inject(SqlDatabase) private readonly db: SqlDatabase) {}

  /** Public list: groups in display order. */
  async list() {
    const data = await this.db.query<MenuGroupRecord>(
      `SELECT ${columns} FROM menu_groups g ORDER BY g.sortOrder,g.id`,
    );
    return { data: data.map(normalize) };
  }

  /** Barista list: same order, plus how many non-archived products each group holds. */
  async listForBarista() {
    const data = await this.db.query<MenuGroupRecord & { productCount: unknown }>(
      `SELECT ${columns},COUNT(p.id) AS productCount FROM menu_groups g LEFT JOIN products p ON p.menuGroup=g.id AND p.isArchived=0 GROUP BY g.id,g.name,g.description,g.sortOrder ORDER BY g.sortOrder,g.id`,
    );
    return {
      data: data.map(
        (group): BaristaMenuGroupRecord => ({
          ...normalize(group),
          productCount: Number(group.productCount),
        }),
      ),
    };
  }

  async update(id: string, dto: UpdateMenuGroupDto) {
    if (!isMenuGroup(id)) throw new NotFoundException('Grupo principal no encontrado');
    await this.db.execute(
      'UPDATE menu_groups SET name=?,description=?,sortOrder=? WHERE id=?',
      [dto.name.trim(), dto.description.trim(), dto.sortOrder, id],
    );
    const [data] = await this.db.query<MenuGroupRecord>(
      `SELECT ${columns} FROM menu_groups g WHERE g.id=?`,
      [id],
    );
    if (!data) throw new NotFoundException('Grupo principal no encontrado');
    return { data: normalize(data) };
  }
}

function normalize(group: MenuGroupRecord): MenuGroupRecord {
  return {
    id: group.id,
    name: group.name,
    description: group.description,
    sortOrder: Number(group.sortOrder),
  };
}

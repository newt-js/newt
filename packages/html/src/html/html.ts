/** HTML already escaped: what an element paints, and the only thing that is put in a page as it is. */
export class Html {

  constructor(readonly value: string) {}

  toString(): string {
    return this.value
  }

}

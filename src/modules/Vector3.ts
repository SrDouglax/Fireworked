export class Vector3 {
  constructor(public x: number = 0, public y: number = 0, public z: number = 0) {}

  /**
   * Adiciona outro vetor a este vetor.
   * @param other O outro vetor para adicionar.
   * @returns Um novo vetor resultante da adição.
   */
  add(other: Vector3): Vector3 {
    return new Vector3(this.x + other.x, this.y + other.y, this.z + other.z);
  }

  /**
   * Subtrai outro vetor deste vetor.
   * @param other O outro vetor para subtrair.
   * @returns Um novo vetor resultante da subtração.
   */
  subtract(other: Vector3): Vector3 {
    return new Vector3(this.x - other.x, this.y - other.y, this.z - other.z);
  }

  /**
   * Multiplica este vetor por um escalar.
   * @param scalar O valor escalar para multiplicar.
   * @returns Um novo vetor resultante da multiplicação.
   */
  multiplyScalar(scalar: number): Vector3 {
    return new Vector3(this.x * scalar, this.y * scalar, this.z * scalar);
  }

  /**
   * Divide este vetor por um escalar.
   * @param scalar O valor escalar para dividir.
   * @returns Um novo vetor resultante da divisão.
   */
  divideScalar(scalar: number): Vector3 {
    if (scalar === 0) {
      console.warn('Divisão por zero em Vector3.divideScalar');
      return new Vector3(0, 0, 0); // Retorna um vetor zero ou lança um erro, dependendo do seu caso
    }
    return new Vector3(this.x / scalar, this.y / scalar, this.z / scalar);
  }

  /**
   * Calcula o comprimento (magnitude) do vetor.
   * @returns O comprimento do vetor.
   */
  magnitude(): number {
    return Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z);
  }

  /**
   * Normaliza o vetor (transforma-o em um vetor unitário com comprimento 1).
   * @returns Um novo vetor normalizado.
   */
  normalize(): Vector3 {
    const mag = this.magnitude();
    if (mag === 0) {
      return new Vector3(0, 0, 0);
    }
    return this.divideScalar(mag);
  }

  /**
   * Calcula a distância entre este vetor e outro vetor.
   * @param other O outro vetor.
   * @returns A distância entre os dois vetores.
   */
  distanceTo(other: Vector3): number {
    const dx = this.x - other.x;
    const dy = this.y - other.y;
    const dz = this.z - other.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  /**
   * Cria uma cópia deste vetor.
   * @returns Um novo vetor que é uma cópia exata deste.
   */
  clone(): Vector3 {
    return new Vector3(this.x, this.y, this.z);
  }

  /**
   * Define os componentes x, y, z do vetor.
   * @param x O novo valor para x.
   * @param y O novo valor para y.
   * @param z O novo valor para z.
   * @returns Este vetor (para encadeamento de métodos).
   */
  set(x: number, y: number, z: number): this {
    this.x = x;
    this.y = y;
    this.z = z;
    return this;
  }

  /**
   * Define os componentes do vetor a partir de outro vetor.
   * @param other O vetor para copiar.
   * @returns Este vetor (para encadeamento de métodos).
   */
  copy(other: Vector3): this {
    this.x = other.x;
    this.y = other.y;
    this.z = other.z;
    return this;
  }

  /**
   * Calcula o produto escalar (dot product) com outro vetor.
   * @param other O outro vetor.
   * @returns O produto escalar.
   */
  dot(other: Vector3): number {
    return this.x * other.x + this.y * other.y + this.z * other.z;
  }

  /**
   * Gera um vetor aleatório dentro de um cubo com coordenadas especificadas.
   * @param minX Coordenada mínima em X.
   * @param maxX Coordenada máxima em X.
   * @param minY Coordenada mínima em Y.
   * @param maxY Coordenada máxima em Y.
   * @param minZ Coordenada mínima em Z.
   * @param maxZ Coordenada máxima em Z.
   * @returns Um novo vetor com valores aleatórios dentro do intervalo.
   */
  static random(minX: number = -1, maxX: number = 1, minY: number = -1, maxY: number = 1, minZ: number = -1, maxZ: number = 1): Vector3 {
    const x = Math.random() * (maxX - minX) + minX;
    const y = Math.random() * (maxY - minY) + minY;
    const z = Math.random() * (maxZ - minZ) + minZ;
    return new Vector3(x, y, z);
  }

  /**
   * Gera um vetor aleatório unitário (magnitude 1).
   * @returns Um novo vetor unitário aleatório.
   */
  static randomUnit(): Vector3 {
    const x = Math.random() * 2 - 1; // Entre -1 e 1
    const y = Math.random() * 2 - 1;
    const z = Math.random() * 2 - 1;
    return new Vector3(x, y, z).normalize();
  }
}
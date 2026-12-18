/** Yeniden denemenin işe yaramayacağı hata */
export class KaliciHata extends Error {}

/** Karşı tarafın "şu kadar saniye bekle" dediği hata */
export class BekleHatasi extends Error {
  constructor(mesaj: string, readonly saniye: number) { super(mesaj); }
}

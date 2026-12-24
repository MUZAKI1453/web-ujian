export type WindowSize = { screenWidth: number; screenHeight: number; innerWidth: number; innerHeight: number; outerWidth: number; outerHeight: number };

// Zoom browser mengecilkan innerWidth DAN innerHeight dengan perbandingan yang sama, sedangkan layar terbagi
// atau panel samping hanya mempersempit lebar. outerWidth (ukuran jendela) tidak terpengaruh zoom.
export function isSplitScreen({ screenWidth, screenHeight, innerWidth, innerHeight, outerWidth, outerHeight }: WindowSize) {
    if (screenWidth < 600) return false;
    if (outerWidth > 0 && outerWidth < screenWidth * 0.8) return true;
    // Keyboard di layar ikut mengurangi tinggi; akibatnya hanya lebih longgar, tidak pernah salah menuduh.
    const zoom = Math.min(1, innerHeight / (outerHeight || screenHeight));
    return innerWidth < screenWidth * 0.8 * zoom;
}

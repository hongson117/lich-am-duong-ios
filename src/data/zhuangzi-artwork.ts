import type { ImageSource } from 'expo-image';

export type ZhuangziArtEntry = {
  chapter: number;
  title: string;
  image: number | ImageSource;
  thumbnail: number | ImageSource;
  detail: number | ImageSource;
};

export const zhuangziArtworkList: ZhuangziArtEntry[] = [
  { chapter: 1, title: "Tiêu Dao Du", image: require("../../assets/zhuangzi/zz-01.webp"), thumbnail: require("../../assets/zhuangzi/zz-01.thumb.webp"), detail: require("../../assets/zhuangzi-details/zz-01.webp") },
  { chapter: 2, title: "Tề Vật Luận", image: require("../../assets/zhuangzi/zz-02.webp"), thumbnail: require("../../assets/zhuangzi/zz-02.thumb.webp"), detail: require("../../assets/zhuangzi-details/zz-02.webp") },
  { chapter: 3, title: "Dưỡng Sinh Chủ", image: require("../../assets/zhuangzi/zz-03.webp"), thumbnail: require("../../assets/zhuangzi/zz-03.thumb.webp"), detail: require("../../assets/zhuangzi-details/zz-03.webp") },
  { chapter: 4, title: "Nhân Gian Thế", image: require("../../assets/zhuangzi/zz-04.webp"), thumbnail: require("../../assets/zhuangzi/zz-04.thumb.webp"), detail: require("../../assets/zhuangzi-details/zz-04.webp") },
  { chapter: 5, title: "Đức Sung Phù", image: require("../../assets/zhuangzi/zz-05.webp"), thumbnail: require("../../assets/zhuangzi/zz-05.thumb.webp"), detail: require("../../assets/zhuangzi-details/zz-05.webp") },
  { chapter: 6, title: "Đại Tông Sư", image: require("../../assets/zhuangzi/zz-06.webp"), thumbnail: require("../../assets/zhuangzi/zz-06.thumb.webp"), detail: require("../../assets/zhuangzi-details/zz-06.webp") },
  { chapter: 7, title: "Ứng Đế Vương", image: require("../../assets/zhuangzi/zz-07.webp"), thumbnail: require("../../assets/zhuangzi/zz-07.thumb.webp"), detail: require("../../assets/zhuangzi-details/zz-07.webp") },
  { chapter: 8, title: "Biền Mẫu", image: require("../../assets/zhuangzi/zz-08.webp"), thumbnail: require("../../assets/zhuangzi/zz-08.thumb.webp"), detail: require("../../assets/zhuangzi-details/zz-08.webp") },
  { chapter: 9, title: "Mã Đề", image: require("../../assets/zhuangzi/zz-09.webp"), thumbnail: require("../../assets/zhuangzi/zz-09.thumb.webp"), detail: require("../../assets/zhuangzi-details/zz-09.webp") },
  { chapter: 10, title: "Khư Khiếp", image: require("../../assets/zhuangzi/zz-10.webp"), thumbnail: require("../../assets/zhuangzi/zz-10.thumb.webp"), detail: require("../../assets/zhuangzi-details/zz-10.webp") },
  { chapter: 11, title: "Tại Hựu", image: require("../../assets/zhuangzi/zz-11.webp"), thumbnail: require("../../assets/zhuangzi/zz-11.thumb.webp"), detail: require("../../assets/zhuangzi-details/zz-11.webp") },
  { chapter: 12, title: "Thiên Địa", image: require("../../assets/zhuangzi/zz-12.webp"), thumbnail: require("../../assets/zhuangzi/zz-12.thumb.webp"), detail: require("../../assets/zhuangzi-details/zz-12.webp") },
  { chapter: 13, title: "Thiên Đạo", image: require("../../assets/zhuangzi/zz-13.webp"), thumbnail: require("../../assets/zhuangzi/zz-13.thumb.webp"), detail: require("../../assets/zhuangzi-details/zz-13.webp") },
  { chapter: 14, title: "Thiên Vận", image: require("../../assets/zhuangzi/zz-14.webp"), thumbnail: require("../../assets/zhuangzi/zz-14.thumb.webp"), detail: require("../../assets/zhuangzi-details/zz-14.webp") },
  { chapter: 15, title: "Khắc Ý", image: require("../../assets/zhuangzi/zz-15.webp"), thumbnail: require("../../assets/zhuangzi/zz-15.thumb.webp"), detail: require("../../assets/zhuangzi-details/zz-15.webp") },
  { chapter: 16, title: "Thiện Tính", image: require("../../assets/zhuangzi/zz-16.webp"), thumbnail: require("../../assets/zhuangzi/zz-16.thumb.webp"), detail: require("../../assets/zhuangzi-details/zz-16.webp") },
  { chapter: 17, title: "Thu Thủy", image: require("../../assets/zhuangzi/zz-17.webp"), thumbnail: require("../../assets/zhuangzi/zz-17.thumb.webp"), detail: require("../../assets/zhuangzi-details/zz-17.webp") },
  { chapter: 18, title: "Chí Lạc", image: require("../../assets/zhuangzi/zz-18.webp"), thumbnail: require("../../assets/zhuangzi/zz-18.thumb.webp"), detail: require("../../assets/zhuangzi-details/zz-18.webp") },
  { chapter: 19, title: "Đạt Sinh", image: require("../../assets/zhuangzi/zz-19.webp"), thumbnail: require("../../assets/zhuangzi/zz-19.thumb.webp"), detail: require("../../assets/zhuangzi-details/zz-19.webp") },
  { chapter: 20, title: "Sơn Mộc", image: require("../../assets/zhuangzi/zz-20.webp"), thumbnail: require("../../assets/zhuangzi/zz-20.thumb.webp"), detail: require("../../assets/zhuangzi-details/zz-20.webp") },
  { chapter: 21, title: "Điền Tử Phương", image: require("../../assets/zhuangzi/zz-21.webp"), thumbnail: require("../../assets/zhuangzi/zz-21.thumb.webp"), detail: require("../../assets/zhuangzi-details/zz-21.webp") },
  { chapter: 22, title: "Tri Bắc Du", image: require("../../assets/zhuangzi/zz-22.webp"), thumbnail: require("../../assets/zhuangzi/zz-22.thumb.webp"), detail: require("../../assets/zhuangzi-details/zz-22.webp") },
  { chapter: 23, title: "Canh Tang Sở", image: require("../../assets/zhuangzi/zz-23.webp"), thumbnail: require("../../assets/zhuangzi/zz-23.thumb.webp"), detail: require("../../assets/zhuangzi-details/zz-23.webp") },
  { chapter: 24, title: "Từ Vô Quỷ", image: require("../../assets/zhuangzi/zz-24.webp"), thumbnail: require("../../assets/zhuangzi/zz-24.thumb.webp"), detail: require("../../assets/zhuangzi-details/zz-24.webp") },
  { chapter: 25, title: "Tắc Dương", image: require("../../assets/zhuangzi/zz-25.webp"), thumbnail: require("../../assets/zhuangzi/zz-25.thumb.webp"), detail: require("../../assets/zhuangzi-details/zz-25.webp") },
  { chapter: 26, title: "Ngoại Vật", image: require("../../assets/zhuangzi/zz-26.webp"), thumbnail: require("../../assets/zhuangzi/zz-26.thumb.webp"), detail: require("../../assets/zhuangzi-details/zz-26.webp") },
  { chapter: 27, title: "Ngụ Ngôn", image: require("../../assets/zhuangzi/zz-27.webp"), thumbnail: require("../../assets/zhuangzi/zz-27.thumb.webp"), detail: require("../../assets/zhuangzi-details/zz-27.webp") },
  { chapter: 28, title: "Nhượng Vương", image: require("../../assets/zhuangzi/zz-28.webp"), thumbnail: require("../../assets/zhuangzi/zz-28.thumb.webp"), detail: require("../../assets/zhuangzi-details/zz-28.webp") },
  { chapter: 29, title: "Đạo Chích", image: require("../../assets/zhuangzi/zz-29.webp"), thumbnail: require("../../assets/zhuangzi/zz-29.thumb.webp"), detail: require("../../assets/zhuangzi-details/zz-29.webp") },
  { chapter: 30, title: "Thuyết Kiếm", image: require("../../assets/zhuangzi/zz-30.webp"), thumbnail: require("../../assets/zhuangzi/zz-30.thumb.webp"), detail: require("../../assets/zhuangzi-details/zz-30.webp") },
  { chapter: 31, title: "Ngư Phủ", image: require("../../assets/zhuangzi/zz-31.webp"), thumbnail: require("../../assets/zhuangzi/zz-31.thumb.webp"), detail: require("../../assets/zhuangzi-details/zz-31.webp") },
  { chapter: 32, title: "Liệt Ngự Khấu", image: require("../../assets/zhuangzi/zz-32.webp"), thumbnail: require("../../assets/zhuangzi/zz-32.thumb.webp"), detail: require("../../assets/zhuangzi-details/zz-32.webp") },
  { chapter: 33, title: "Thiên Hạ", image: require("../../assets/zhuangzi/zz-33.webp"), thumbnail: require("../../assets/zhuangzi/zz-33.thumb.webp"), detail: require("../../assets/zhuangzi-details/zz-33.webp") },
];

export function zhuangziArtwork(chapter: number): ZhuangziArtEntry {
  return zhuangziArtworkList[Math.max(0, Math.min(zhuangziArtworkList.length - 1, chapter - 1))];
}

export function zhuangziDetailArtwork(chapter: number): number | ImageSource {
  return zhuangziArtwork(chapter).detail;
}

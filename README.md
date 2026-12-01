# VACHE site — Sức khỏe Cộng đồng

Full static copy of the VACHE news site (634 pages, 1,134 search entries, all images),
moved off `vache.williamtran.tech` to **suckhoecongdong.net.vn**.

- Site files: repository root
- Canonical, Open Graph, RSS and sitemap URLs point to `https://suckhoecongdong.net.vn`.
- Every internal link is relative, so the site works on the domain root and on a sub-path
  (GitHub Pages preview).

## Preview link (GitHub Pages)
Settings → Pages → Source: *Deploy from a branch* → branch `gh-pages`, folder `/ (root)`.
Preview URL: https://vlt1979.github.io/vache/

## Go live on suckhoecongdong.net.vn
1. Add `CNAME` containing `suckhoecongdong.net.vn`.
2. At the domain's DNS: A records for `@` → 185.199.108.153, 185.199.109.153,
   185.199.110.153, 185.199.111.153; CNAME `www` → `vlt1979.github.io`.
3. Settings → Pages → Custom domain → `suckhoecongdong.net.vn`, tick *Enforce HTTPS*.

## Trang quản trị (mới)
- `quan-tri/` — trang quản trị cho Ban biên tập & quản lý hội viên: soạn bài có trợ lý AI và nói thành chữ,
  duyệt bài, hội viên (loại / chức danh / đơn vị), phân quyền, nhật ký. Mở: `<địa chỉ trang>/quan-tri/`.
  Bản trình diễn: dữ liệu lưu trong trình duyệt.
- `api/` — máy chủ AI trung gian (Cloudflare Worker + Claude). Xem `api/README.md`.
- `tien-ich/` — Trang Tiện ích của Hội viên (bản trình diễn).
- `docs/` — báo cáo kỹ thuật, hướng dẫn cộng tác. `CLAUDE.md` — quy tắc cho người và Claude cùng làm repo.

## Notes
- Static site: "Đăng nhập" and the membership form display as on the original but have no
  backend (the original did not submit data either).

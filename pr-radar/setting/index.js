import { parseFilter } from '../utils/github.js'

const NEW_TOKEN_URL = 'https://github.com/settings/personal-access-tokens/new'
  + '?name=PR+Radar&expires_in=30&pull_requests=read&statuses=read'

const card = { padding: '14px', marginBottom: '14px', borderRadius: '8px', background: '#ffffff' }
const field = { padding: '10px', margin: '10px 0', border: '1px solid #1f9940', borderRadius: '6px' }
const line = (text, color = '#333333') =>
  Text({ paragraph: true, style: { fontSize: '14px', color } }, text)

AppSettingsPage({
  build({ settingsStorage }) {
    const hasToken = !!settingsStorage.getItem('githubToken')
    const filter = settingsStorage.getItem('filter') || ''

    // The saved token is never put back into the page.
    const tokenCard = View({ style: card }, [
      Text({ bold: true, paragraph: true }, 'GitHub token'),
      line(hasToken ? 'Đã lưu token.' : 'Chưa có token.', hasToken ? '#1f9940' : '#c0392b'),
      View({ style: field }, [
        TextInput({
          label: hasToken ? 'Bấm để thay token' : 'Bấm để nhập token',
          placeholder: 'github_pat_...',
          value: '',
          onChange: (value) => {
            const token = String(value || '').replace(/\s/g, '')
            if (token) settingsStorage.setItem('githubToken', token)
          },
        }),
      ]),
      hasToken && Button({
        label: 'Xóa token',
        color: 'secondary',
        onClick: () => settingsStorage.removeItem('githubToken'),
      }),
      line('Dùng token fine-grained, chỉ đọc, hạn ngắn. Token chỉ gửi tới api.github.com, không gửi sang đồng hồ.'),
      Link({ source: NEW_TOKEN_URL }, 'Tạo token trên GitHub'),
    ].filter(Boolean))

    const filterCard = View({ style: card }, [
      Text({ bold: true, paragraph: true }, 'Chỉ các repo hoặc tổ chức này'),
      View({ style: field }, [
        TextInput({
          label: 'Bấm để sửa. Để trống là lấy tất cả.',
          placeholder: 'my-org, someone/repo',
          value: filter,
          onChange: (value) => settingsStorage.setItem('filter', String(value || '').trim()),
        }),
      ]),
      parseFilter(filter).valid
        ? line('Cách nhau bằng dấu phẩy, tối đa 6 mục.')
        : line('Bộ lọc sai. Ví dụ đúng: my-org, someone/repo. Tối đa 6 mục.', '#c0392b'),
    ])

    return View({ style: { padding: '16px', background: '#f2f2f2' } }, [tokenCard, filterCard])
  },
})

const HINT = { style: { fontSize: '13px', color: '#666', margin: '8px 0 20px' }, paragraph: true }
const FIELD = { border: '1px solid #ccc', borderRadius: '8px', padding: '8px 12px' }

AppSettingsPage({
  build({ settingsStorage }) {
    const field = (key, label, placeholder) =>
      View({ style: FIELD }, [
        TextInput({
          label,
          placeholder,
          value: settingsStorage.getItem(key) || '',
          onChange: (value) => settingsStorage.setItem(key, value.trim()),
        }),
      ])

    return View({ style: { padding: '16px 20px' } }, [
      field('url', 'URL server', 'http://192.168.1.10:8787'),
      Text(HINT, 'Dòng "URL" mà mac/server.mjs in ra, hoặc địa chỉ https của Tailscale.'),
      field('token', 'Token', '32 ký tự'),
      Text(HINT, 'Token nằm trong ~/.claude-monitor/token trên Mac. Dùng http thì chỉ mở ở mạng bạn tin tưởng.'),
    ])
  },
})

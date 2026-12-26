import { createTheme } from '@mui/material/styles';

const theme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: '#EA580C', contrastText: '#171717' },
    secondary: { main: '#431407', contrastText: '#FFFFFF' },
    background: { default: '#FFF7ED', paper: '#FFFFFF' },
    text: { primary: '#431407', secondary: '#57534E' },
  },
  typography: {
    fontFamily: 'Arial, Helvetica, sans-serif',
    button: { textTransform: 'none', fontWeight: 600 },
  },
  shape: { borderRadius: 12 },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { padding: '10px 20px' } },
    },
  },
});

export default theme;
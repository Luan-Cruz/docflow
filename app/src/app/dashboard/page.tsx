import { Box, Card, CardContent, Typography, Divider } from '@mui/material';

export default function DashboardPage() {
  return (
    <Box component="section">
      <Typography variant="h4" sx={{ fontWeight: 700 }}>Bem-vindo ao DocFlow!</Typography>
      <Typography sx={{ mt: 1, mb: 4, color: '#78350F' }}>Gerencie seus documentos e processos.</Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', xl: 'repeat(4, minmax(0, 1fr))' }, gap: 2 }}>
        {['Documentos', 'Em tramitação', 'Recebidos', 'Concluídos'].map(label => (
          <Card key={label} variant="outlined" sx={{ bgcolor: '#fff', borderColor: '#FED7AA', borderRadius: 3 }}>
            <CardContent>
              <Typography sx={{ color: '#78350F' }}>{label}</Typography>
              <Typography variant="h3" sx={{ fontWeight: 700, color: '#EA580C', mt: 2 }}>—</Typography>
            </CardContent>
          </Card>
        ))}
      </Box>
      <Card variant="outlined" sx={{ mt: 4, bgcolor: '#fff', borderColor: '#FED7AA', borderRadius: 3 }}>
        <CardContent>
          <Typography variant="h6" sx={{ fontWeight: 600 }}>Atividades recentes</Typography>
          <Divider sx={{ mt: 2 }} />
          <Typography sx={{ py: 6, textAlign: 'center', color: '#78350F' }}>Nenhuma atividade disponível.</Typography>
        </CardContent>
      </Card>
    </Box>
  );
}
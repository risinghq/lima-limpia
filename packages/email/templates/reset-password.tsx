import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  pixelBasedPreset,
  Section,
  Tailwind,
  Text,
} from '@react-email/components';

const previewYear = new Date().getFullYear();

interface PasswordResetEmailProps {
  userName?: string;
  resetUrl: string;
  currentYear?: number;
}

function PasswordResetEmail({ userName, resetUrl, currentYear = previewYear }: PasswordResetEmailProps) {
  const previewText = 'Restablecer tu contraseña en Lima Limpia';

  return (
    <Html lang="es">
      <Head />
      <Tailwind
        config={{
          presets: [pixelBasedPreset],
        }}
      >
        <Body className="mx-auto my-auto bg-white px-2 font-sans">
          <Preview>{previewText}</Preview>
          <Container className="mx-auto my-10 max-w-[465px] rounded border border-solid border-[#eaeaea] p-5">
            <Heading className="mx-0 my-[30px] p-0 text-center text-[24px] font-normal text-black">
              Restablecer tu contraseña en <strong>Lima Limpia</strong>
            </Heading>
            {userName ? <Text className="text-[14px] leading-6 text-black">Hola {userName},</Text> : null}
            <Text className="text-[14px] leading-6 text-black">
              Recibimos una solicitud para restablecer la contraseña de tu cuenta. Haz clic en el siguiente botón para
              establecer una nueva contraseña:
            </Text>
            <Section className="mx-8 text-center">
              <Button
                className="rounded bg-[#000000] px-5 py-3 text-center text-[12px] font-semibold text-white no-underline"
                href={resetUrl}
              >
                Restablecer contraseña
              </Button>
            </Section>
            <Text className="text-[14px] leading-6 text-black">O copia y pega este enlace en tu navegador:</Text>
            <Text className="text-[14px] leading-6 break-all text-[#666666]">{resetUrl}</Text>
            <Hr className="mx-0 my-[26px] w-full border border-solid border-[#eaeaea]" />
            <Text className="text-[14px] leading-6 text-[#666666]">
              Este enlace expirará en 1 hora por razones de seguridad.
            </Text>
            <Text className="text-[14px] leading-6 text-[#666666]">
              Si no solicitaste restablecer tu contraseña, puedes ignorar este correo de forma segura.
            </Text>
            <Hr className="mx-0 my-[26px] w-full border border-solid border-[#eaeaea]" />
            <Text className="text-center text-[12px] leading-6 text-[#666666]">
              © {currentYear} Lima Limpia. Todos los derechos reservados.
            </Text>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}

export default PasswordResetEmail;

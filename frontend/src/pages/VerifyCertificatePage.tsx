import { FormEvent, useState } from 'react';
import { Icon } from '../components/Icon';
import { usePlatform } from '../context/PlatformContext';
import { platformApi } from '../services/platformApi';
import { Certificate } from '../types/platform';

export function VerifyCertificatePage() {
  const { token, studentId, certificates, setStatusMessage } = usePlatform();
  const [codeQuery, setCodeQuery] = useState('');
  const [queryStudentId, setQueryStudentId] = useState(studentId);
  const [results, setResults] = useState<Certificate[]>(certificates);
  const [hasSearched, setHasSearched] = useState(false);
  const [searching, setSearching] = useState(false);

  async function handleVerify(e: FormEvent) {
    e.preventDefault();
    const trimmedCode = codeQuery.trim();
    const trimmedStudent = queryStudentId.trim();

    if (!trimmedCode && !trimmedStudent) {
      setStatusMessage('Ingresa un código de certificado o un ID de alumno para consultar.');
      return;
    }

    setSearching(true);
    setHasSearched(true);
    try {
      if (trimmedCode) {
        const cert = await platformApi.verifyCertificateByCode(trimmedCode);
        setResults([cert]);
        setStatusMessage(`Certificado válido: ${cert.certificateCode}`);
      } else {
        if (!token) {
          throw new Error('Inicia sesión para consultar certificados por ID de alumno.');
        }
        const data = await platformApi.getCertificatesByStudent(trimmedStudent, token);
        const list = Array.isArray(data)
          ? data
          : (data as unknown as { value?: Certificate[] }).value ?? [];
        setResults(list);
        setStatusMessage(
          list.length > 0
            ? `Se encontraron ${list.length} certificado(s) del alumno.`
            : 'Este alumno aún no tiene certificados emitidos.',
        );
      }
    } catch (err) {
      setResults([]);
      setStatusMessage(err instanceof Error ? err.message : 'No se encontró el certificado.');
    } finally {
      setSearching(false);
    }
  }

  const displayed = hasSearched ? results : certificates;

  return (
    <section className="grid-main-side">
      <article className="card">
        <div className="card-header">
          <div>
            <h2>Verificación pública</h2>
            <p className="muted">Valida cualquier certificado usando su código único.</p>
          </div>
          <span className="pill">
            <Icon name="shield" size={13} /> Validación
          </span>
        </div>

        <form onSubmit={handleVerify} className="form-grid">
          <label>
            Código del certificado (verificación pública)
            <input
              placeholder="Ej. CERT-MWWNY641-B8AEEB94"
              value={codeQuery}
              onChange={(e) => setCodeQuery(e.target.value)}
            />
          </label>
          <label>
            O buscar todos los del alumno (ID opcional)
            <input
              placeholder="UUID del alumno"
              value={queryStudentId}
              onChange={(e) => setQueryStudentId(e.target.value)}
            />
          </label>
          <button type="submit" className="primary block" disabled={searching}>
            <Icon name="search" size={16} />
            {searching ? 'Verificando...' : 'Verificar certificado'}
          </button>
        </form>
      </article>

      <article className="card">
        <div className="card-header">
          <div>
            <h2>Diplomas emitidos</h2>
            <p className="muted">Credenciales verificadas en el sistema.</p>
          </div>
          <span className="pill">{displayed.length}</span>
        </div>

        {displayed.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">
              <Icon name="award" size={24} />
            </div>
            <strong>Sin diplomas por mostrar</strong>
            <p className="muted">
              Ingresa un código de certificado o un ID de alumno para verificar.
            </p>
          </div>
        ) : (
          <div className="form-grid">
            {displayed.map((cert) => (
              <div key={cert.id} className="cert-diploma">
                <div className="cert-header">
                  <span className="pill gold">
                    <Icon name="shield" size={13} /> Verificado
                  </span>
                  <span className="cert-code">{cert.certificateCode}</span>
                </div>
                <strong>{cert.courseTitle || 'Curso completado'}</strong>
                {cert.recipientName && (
                  <p className="muted" style={{ marginTop: '4px' }}>
                    Otorgado a: {cert.recipientName}
                  </p>
                )}
                <p className="muted" style={{ marginTop: '4px' }}>
                  Emitido el {new Date(cert.issuedAt).toLocaleDateString()}
                </p>
                <div style={{ marginTop: '10px' }}>
                  <a
                    className="btn-link primary"
                    href={platformApi.getCertificatePdfUrl(cert.certificateCode)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Icon name="award" size={15} /> Ver / Descargar PDF
                  </a>
                </div>
                <div className="cert-seal">
                  <Icon name="award" size={26} />
                </div>
              </div>
            ))}
          </div>
        )}
      </article>
    </section>
  );
}

import {terrainNote,terrainService} from '../services/terrainManagement'
import {terrainStateText,type TerrainAnalysis} from './terrainAnalysis'

const number=new Intl.NumberFormat('nl-NL',{maximumFractionDigits:2})
export function TerrainAnalysisPanel({result}:{result:TerrainAnalysis}){
  return <section className="card form-stack" aria-label="Terreinbeheerders in onderzoeksgebied">
    <h3>Terreinbeheerders</h3>
    <p>{terrainStateText(result)}</p>
    {result.rows.filter(row=>row.atIncident).length>1&&<p>Meerdere terreinbeheerders geregistreerd op de incidentlocatie.</p>}
    {result.overlapM2>0&&<p>Overlap tussen verschillende beheerders · {number.format(result.overlapM2/10_000)} ha</p>}
    {result.rows.map(row=><details key={row.name}>
      <summary><strong>{row.name}</strong> · {number.format(row.m2/10_000)} ha · {number.format(row.percent)}%</summary>
      <p>{row.polygons} beheerpolygonen · {row.statuses.join(', ')} · {row.atIncident?'Op de incidentlocatie':'Geen geregistreerd vlak op de incidentlocatie'}</p>
      <p className="help">{row.types.join(', ')||'Natuurbeheertype onbekend'}</p>
    </details>)}
    <p className="help">{terrainNote}</p>
    <a href={terrainService} rel="noreferrer" target="_blank">Provincie Utrecht – SNL</a>
  </section>
}

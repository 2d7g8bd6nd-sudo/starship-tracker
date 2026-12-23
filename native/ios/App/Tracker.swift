import SwiftUI
import ActivityKit
import WidgetKit

@main struct Tracker: App {
    var body: some Scene { WindowGroup { Dashboard() } }
}

struct Dashboard: View {
    @Environment(\.scenePhase) private var scene
    @State private var flight: Flight?
    @State private var message = "Consultando la cuenta atrás…"
    var body: some View {
        NavigationStack {
            List {
                Section("Próximo vuelo") {
                    if let id=flight?.flight, let target=flight?.launch {
                        Text("Flight \(id)").font(.headline)
                        Counter(target:target).font(.title)
                        Text(target,style:.date)
                        Text(target,style:.time)
                        Button("Mostrar en la pantalla de bloqueo") { Task { await start() } }
                    }
                    Text(message)
                    Button("Cerrar actividad") { Task { await finish() } }
                }
                Section("Seguimiento") {
                    Link("Mission Control",destination:site.appendingPathComponent("mission.html"))
                    Link("Starbase",destination:site.appendingPathComponent("starbase.html"))
                    Link("Raptor 3D",destination:site.appendingPathComponent("raptor.html"))
                    Link("Operaciones",destination:site.appendingPathComponent("operaciones.html"))
                }
            }.navigationTitle("Starship Tracker")
        }.task(id:scene) {
            guard scene == .active else { return }
            while !Task.isCancelled {
                let latest=await Flight.fetch()
                guard !Task.isCancelled else { return }
                flight=latest
                message=latest?.launch == nil ? "Sin T−0 vigente. Consulta Mission Control." : "Hora prevista según la última consulta."
                for activity in Activity<Launch>.activities {
                    if let date=latest?.launch, let expiry=latest?.expiry, latest?.flight == activity.attributes.flight {
                        await activity.update(ActivityContent(state:Launch.ContentState(target:date),staleDate:min(date,expiry)))
                    } else { await activity.end(nil,dismissalPolicy:.immediate) }
                }
                try? await Task.sleep(nanoseconds:30_000_000_000)
            }
        }
    }
    func finish() async {
        for activity in Activity<Launch>.activities { await activity.end(nil,dismissalPolicy:.immediate) }
    }
    func start() async {
        guard ActivityAuthorizationInfo().areActivitiesEnabled else {message="Activa las actividades en directo en Ajustes."; return}
        guard let id=flight?.flight,let date=flight?.launch,let expiry=flight?.expiry else {return}
        await finish()
        do {
            _ = try Activity<Launch>.request(attributes:Launch(flight:id),
                content:ActivityContent(state:Launch.ContentState(target:date),staleDate:min(date,expiry)),pushType:nil)
            message="Actividad iniciada. Abre la app para actualizar el horario."
        } catch {message="No se pudo iniciar la actividad."}
    }
}

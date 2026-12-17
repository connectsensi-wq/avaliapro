import { SignIn } from "@clerk/nextjs";

export default function Page() {
  return (
    <div className="w-full max-w-md flex flex-col items-center space-y-6">
      <div className="text-center space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Acesse sua conta
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Entre com seu e-mail para acessar o Portal do Profissional ou Painel Administrativo.
        </p>
      </div>

      <SignIn
        signUpUrl="/sign-in"
        withSignUp={false}
        transferable={false}
        fallbackRedirectUrl="/portal"
        appearance={{
          variables: {
            colorPrimary: "#059669",
            colorTextOnPrimaryBackground: "#ffffff",
            borderRadius: "0.75rem",
            fontFamily: "var(--font-inter), Inter, sans-serif",
          },
          elements: {
            rootBox: "w-full flex justify-center",
            cardBox: "w-full shadow-none",
            card: "w-full rounded-2xl border border-border bg-card shadow-xs p-6",
            headerTitle: "hidden",
            headerSubtitle: "hidden",
            footer: "hidden",
            footerAction: "hidden",
            formButtonPrimary:
              "bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl h-10 text-sm shadow-xs transition-colors",
            formFieldInput:
              "rounded-xl border-border bg-background text-foreground h-10 text-sm focus:ring-2 focus:ring-emerald-600/25 focus:border-emerald-600",
            formFieldLabel: "text-xs font-medium text-foreground",
            footerActionLink:
              "text-emerald-700 hover:text-emerald-800 font-semibold",
            socialButtonsBlockButton:
              "rounded-xl border-border bg-background hover:bg-muted text-foreground text-sm",
          },
        }}
      />
    </div>
  );
}

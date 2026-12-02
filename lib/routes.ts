type RouteAccessProps = {
  [key: string]: string[];
};

export const routeAccess: RouteAccessProps = {
  "/admin(.*)": ["admin"],
  "/analytics(.*)": ["admin"],
  "/companies(.*)": ["admin"],
  "/specialties(.*)": ["admin"],
  "/services(.*)": ["admin"],
  "/professionals(.*)": ["admin"],
  "/clients(.*)": ["admin"],
  "/accountsreceivable(.*)": ["admin"],
  "/accountspayable(.*)": ["admin"],
  "/invoices(.*)": ["admin"],
  "/taxes(.*)": ["admin"],
  "/professional(.*)": ["professional", "admin"],
  "/record/professional(.*)": ["professional", "admin"],
};

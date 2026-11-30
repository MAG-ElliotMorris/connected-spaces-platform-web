import { describe, expectTypeOf, test } from 'vitest';
import type {
  MainModule,
  IPolymorphismAbstractBaseTestType,
  IPolymorphismNameTestType,
  PolymorphismBaseTestType,
  PolymorphismDerivedValueTestType,
  PolymorphismMultipleInheritanceTestType
} from 'connected-spaces-platform-bindings';

describe('Polymorphism types', () => {
  let csp: MainModule = {} as MainModule;

  test('Derived classes inherit from base', () => {
    expectTypeOf<PolymorphismBaseTestType>().toExtend<IPolymorphismAbstractBaseTestType>();
    expectTypeOf<PolymorphismDerivedValueTestType>().toExtend<PolymorphismBaseTestType>();
    expectTypeOf<PolymorphismDerivedValueTestType>().toExtend<IPolymorphismAbstractBaseTestType>();
    expectTypeOf<PolymorphismMultipleInheritanceTestType>().toExtend<PolymorphismDerivedValueTestType>();
  });

  test('Multiple inheritance class is structurally compatible with the second base', () => {
    // Embind doesn't support multiple inheritance, so the bindings don't declare
    // `extends IPolymorphismNameTestType`.
    // However the derived type declares `name` itself, so it still satisfies the interface.
    expectTypeOf<PolymorphismMultipleInheritanceTestType>().toExtend<IPolymorphismNameTestType>();
  });

  test('Base class does not have derived members', () => {
    expectTypeOf<IPolymorphismAbstractBaseTestType>().not.toHaveProperty('value');
    expectTypeOf<IPolymorphismAbstractBaseTestType>().not.toHaveProperty('name');
    expectTypeOf<PolymorphismBaseTestType>().not.toHaveProperty('value');
  });

  test('Cannot instantiate abstract base class', () => {
    // @ts-expect-error Cannot instantiate abstract class
    const instance: IPolymorphismAbstractBaseTestType = new csp.IPolymorphismAbstractBaseTestType();
  });
});
